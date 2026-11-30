-- ════════════════════════════════════════════════════════════════════════════
-- Referrals: invite a friend, 500 coins each once the friend plays a first season
-- ════════════════════════════════════════════════════════════════════════════
-- Every account gets a short invite code (build-a-player.com/?ref=K7MQ2D). A friend
-- who opens the link and then makes a NEW account is tied to the player who sent it.
-- When that friend has a season on the boards (a row in public.simulations, which
-- every mode's Simulate Season writes and the live server checks), both get 500 coins.
-- A player is paid for at most 3 friends (owner 11-30).
--
-- The game never writes coins for this. Everything is decided in the functions below
-- (security definer, one transaction each), and the coins go in as coin_purchases rows
-- (source 'referral'), which the game collects with the same claim_coin_purchases()
-- that coin packs use; account_guards.sql already lets collected purchases through.
-- Players can't read or write either table directly (RLS on, no policies).
--   • my_referral(device)            the player's code (made on first ask), how many
--                                     friends joined and were paid, and who sent his own
--   • claim_referral(code, device)   the friend, right after sign-up: ties him to the code
--   • settle_referral()               the friend, after a season saves: pays both, once
-- Rules: only an account made in the last 48 hours can be tied to a code; one referrer
-- per account, never his own code; not from a device the referrer has used, and one
-- tied account per device; at most 10 new friends a day per code; once 3 friends have
-- been paid the code ties no one new (a friend already tied still gets his own coins).
-- The coin_purchases refs ('referral:friend:<id>', 'referral:<friend id>') are unique,
-- so nothing is ever paid twice.
--
-- The amount: 500 below and REFERRAL_COINS in src/lib/referralRules.js. The cap: 3 below
-- and REFERRAL_CAP there. node scripts/referral-check.mjs checks the two match.
-- Needs: coin_purchases.sql, account_guards.sql, public.simulations.
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.referral_codes (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  code       text not null unique,
  devices    text[] not null default '{}',     -- the last few devices the player asked from
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  friend_id     uuid primary key references auth.users(id) on delete cascade,   -- one referrer per account
  referrer_id   uuid not null references auth.users(id) on delete cascade,
  code          text not null,
  friend_device text,
  created_at    timestamptz not null default now(),
  outcome       text not null default 'pending',   -- 'pending' | 'paid' (both) | 'friend' (the referrer was at the cap)
  rewarded_at   timestamptz
);
create index if not exists referrals_referrer on public.referrals (referrer_id);
create index if not exists referrals_device on public.referrals (friend_device) where friend_device is not null;

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
revoke all on public.referral_codes, public.referrals from anon, authenticated;

-- ── The player's own invite ──────────────────────────────────────────────────
create or replace function public.my_referral(p_device text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cap constant int := 3;
  coins constant int := 500;
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   -- no 0/O, 1/I/L
  me uuid := auth.uid();
  c text;
  devs text[];
  i int;
  joined int; paid int;
  mine record;
  by_name text;
begin
  -- a guest's ask still answers, so the game knows this is set up and shows "sign in"
  if me is null then
    return jsonb_build_object('ok', false, 'reason', 'signin', 'cap', cap, 'coins', coins);
  end if;

  select code, devices into c, devs from public.referral_codes where user_id = me;
  if c is null then
    for attempt in 1..8 loop
      c := '';
      for i in 1..6 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
      begin
        insert into public.referral_codes (user_id, code) values (me, c);
        exit;
      exception when unique_violation then
        select code into c from public.referral_codes where user_id = me;   -- a second ask at once made it
        exit when c is not null;
      end;
    end loop;
    devs := '{}';
  end if;

  if p_device is not null and p_device ~ '^[A-Za-z0-9-]{6,64}$' and not (p_device = any (devs)) then
    update public.referral_codes
       set devices = (array[p_device] || devices)[1:8]
     where user_id = me;
  end if;

  select count(*), count(*) filter (where outcome = 'paid') into joined, paid
    from public.referrals where referrer_id = me;

  select r.outcome, r.referrer_id into mine from public.referrals r where r.friend_id = me;
  if mine.referrer_id is not null then
    select username into by_name from public.accounts where id = mine.referrer_id;
  end if;

  return jsonb_build_object('ok', true, 'code', c, 'cap', cap, 'coins', coins,
    'joined', joined, 'paid', least(paid, cap),
    'by', case when mine.referrer_id is not null then coalesce(by_name, 'Guest') end,
    'mine', mine.outcome);
end;
$$;

-- ── A new account, tied to the code it came in on ────────────────────────────
-- Answers { ok: true, by } or { ok: false, reason }:
--   'signin' | 'bad' (no such code) | 'self' | 'old' (not a new account) | 'already' (tied before)
--   'device' (the referrer's device, or one already used for a new account) | 'full' (3 paid) | 'busy'
create or replace function public.claim_referral(p_code text, p_device text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cap constant int := 3;
  me uuid := auth.uid();
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  dev text := case when p_device ~ '^[A-Za-z0-9-]{6,64}$' then p_device end;
  ref record;
  born timestamptz;
  n int;
  by_name text;
begin
  if me is null then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  if exists (select 1 from public.referrals where friend_id = me) then
    return jsonb_build_object('ok', false, 'reason', 'already');
  end if;
  if c !~ '^[A-Z0-9]{4,12}$' then
    return jsonb_build_object('ok', false, 'reason', 'bad');
  end if;

  -- the code's row, held to the end: two friends at once can't both slip past the cap
  select user_id, devices into ref from public.referral_codes where code = c for update;
  if ref.user_id is null then
    return jsonb_build_object('ok', false, 'reason', 'bad');
  end if;
  if ref.user_id = me then
    return jsonb_build_object('ok', false, 'reason', 'self');
  end if;

  select created_at into born from auth.users where id = me;
  if born is null or born < now() - interval '48 hours' then
    return jsonb_build_object('ok', false, 'reason', 'old');
  end if;

  if dev is not null and (dev = any (ref.devices)
                          or exists (select 1 from public.referrals where friend_device = dev)) then
    return jsonb_build_object('ok', false, 'reason', 'device');
  end if;

  select count(*) into n from public.referrals where referrer_id = ref.user_id and outcome = 'paid';
  if n >= cap then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  select count(*) into n from public.referrals where referrer_id = ref.user_id and created_at > now() - interval '1 day';
  if n >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'busy');
  end if;

  insert into public.referrals (friend_id, referrer_id, code, friend_device)
  values (me, ref.user_id, c, dev)
  on conflict (friend_id) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'already');
  end if;

  select username into by_name from public.accounts where id = ref.user_id;
  return jsonb_build_object('ok', true, 'by', coalesce(by_name, 'Guest'));
end;
$$;

-- ── The friend's first season: both paid, once ───────────────────────────────
-- Answers { ok: true, outcome: 'paid' | 'friend', coins } when it pays (or paid before: 'done' true),
--         { ok: false, reason: 'signin' | 'none' | 'season' } otherwise ('season': no season on the boards yet)
create or replace function public.settle_referral() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cap constant int := 3;
  coins constant int := 500;
  me uuid := auth.uid();
  r record;
  n int;
  result text;
begin
  if me is null then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  select * into r from public.referrals where friend_id = me for update;
  if r.friend_id is null then
    return jsonb_build_object('ok', false, 'reason', 'none');
  end if;
  if r.outcome <> 'pending' then
    return jsonb_build_object('ok', true, 'done', true, 'outcome', r.outcome, 'coins', coins);
  end if;
  if not exists (select 1 from public.simulations where user_id = me) then
    return jsonb_build_object('ok', false, 'reason', 'season');
  end if;

  -- the referrer's code row, held: his paid count can't pass the cap with two friends at once
  perform 1 from public.referral_codes where user_id = r.referrer_id for update;
  select count(*) into n from public.referrals where referrer_id = r.referrer_id and outcome = 'paid';
  result := case when n < cap then 'paid' else 'friend' end;

  insert into public.coin_purchases (user_id, coins, source, ref)
  values (me, coins, 'referral', 'referral:friend:' || me::text)
  on conflict (ref) do nothing;
  if result = 'paid' then
    insert into public.coin_purchases (user_id, coins, source, ref)
    values (r.referrer_id, coins, 'referral', 'referral:' || me::text)
    on conflict (ref) do nothing;
  end if;

  update public.referrals set outcome = result, rewarded_at = now() where friend_id = me;
  return jsonb_build_object('ok', true, 'outcome', result, 'coins', coins);
end;
$$;

revoke all on function public.my_referral(text) from public;
revoke all on function public.claim_referral(text, text) from public, anon;
revoke all on function public.settle_referral() from public, anon;
grant execute on function public.my_referral(text) to anon, authenticated;
grant execute on function public.claim_referral(text, text) to authenticated;
grant execute on function public.settle_referral() to authenticated;
