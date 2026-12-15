-- ════════════════════════════════════════════════════════════════════════════
-- Blacktop weekly board: online rating gained in Blacktop this week (owner 12-15)
-- ════════════════════════════════════════════════════════════════════════════
-- The week is the Weekly Cup's: Monday 00:00 to Sunday 23:59, New York (src/lib/progress.js weekOf).
-- 1. rating_changes: every rating change the live server books, one row a game, with its mode. Nothing kept
--    the change per game before this, so the board counts games booked from the moment this is run.
-- 2. bump_rating_mode(): bump_rating() plus that row. Only the live server calls it (live/src/rating.js); until
--    this is run the server keeps calling plain bump_rating() and nothing changes.
-- 3. blacktop_weekly(monday): the week's top 50 by Blacktop rating gained (ties: fewer games, then got there
--    first). Anyone can read it (the hub and Ranks show the top 5).
-- 4. pay_blacktop_weekly(monday): once the week is over, the top 3 with a gain are paid 3,000 / 1,500 / 1,000
--    coins as coin_purchases rows (source 'btweek'), which the game collects with claim_coin_purchases() the
--    next time they open it. ref 'btweek:<monday>:<place>' is unique, so however often it runs it pays once.
--    The live server's cron calls it (live/src/btweek.js). Service key only.
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.rating_changes (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  mode     text not null,
  delta    int  not null,
  rating   int  not null,
  at       timestamptz not null default now()
);
create index if not exists rating_changes_mode_at on public.rating_changes (mode, at);
alter table public.rating_changes enable row level security;
revoke all on public.rating_changes from anon, authenticated;

create or replace function public.bump_rating_mode(p_user uuid, p_delta int, p_mode text)
returns table (rating int, best int, played int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  was int;
  r record;
begin
  select o.rating into was from public.online_ratings o where o.user_id = p_user;
  select * into r from public.bump_rating(p_user, p_delta) limit 1;
  if r.rating is null then return; end if;
  -- the real change (the rating never drops under 100); a first game: the delta asked for
  insert into public.rating_changes (user_id, mode, delta, rating)
       values (p_user, left(coalesce(p_mode, 'other'), 24), case when was is null then p_delta else r.rating - was end, r.rating);
  return query select r.rating, r.best, r.played;
end;
$$;
revoke all on function public.bump_rating_mode(uuid, int, text) from public, anon, authenticated;
grant execute on function public.bump_rating_mode(uuid, int, text) to service_role;

create or replace function public.blacktop_weekly(p_start date)
returns table (user_id uuid, username text, gain int, games int)
language sql stable security definer set search_path = public as $$
  select c.user_id, max(a.username), sum(c.delta)::int, count(*)::int
    from public.rating_changes c
    left join public.accounts a on a.id = c.user_id
   where c.mode = 'blacktop'
     and c.at >= (p_start::timestamp at time zone 'America/New_York')
     and c.at <  ((p_start + 7)::timestamp at time zone 'America/New_York')
   group by c.user_id
   order by sum(c.delta) desc, count(*) asc, max(c.at) asc
   limit 50;
$$;
revoke all on function public.blacktop_weekly(date) from public;
grant execute on function public.blacktop_weekly(date) to anon, authenticated;

-- (coin_purchases.sql made these; here in case the live table is older)
alter table public.coin_purchases add column if not exists source text not null default 'stripe';
alter table public.coin_purchases add column if not exists pack text;

create or replace function public.pay_blacktop_weekly(p_start date)
returns int
language plpgsql security definer set search_path = public as $$
declare
  prize int[] := array[3000, 1500, 1000];   -- keep in step with BTW_COINS in src/lib/btWeek.js
  x record;
  i int := 0;
  n int := 0;
begin
  if extract(isodow from p_start) <> 1 then return 0; end if;                              -- a Monday only
  if ((p_start + 7)::timestamp at time zone 'America/New_York') > now() then return 0; end if;  -- the week is over
  for x in select * from public.blacktop_weekly(p_start) loop
    i := i + 1;
    exit when i > 3 or x.gain <= 0;
    insert into public.coin_purchases (user_id, coins, source, pack, ref)
         values (x.user_id, prize[i], 'btweek', 'btweek-' || p_start || '-' || i, 'btweek:' || p_start || ':' || i)
    on conflict (ref) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end;
$$;
revoke all on function public.pay_blacktop_weekly(date) from public, anon, authenticated;
grant execute on function public.pay_blacktop_weekly(date) to service_role;
