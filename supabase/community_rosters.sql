-- ════════════════════════════════════════════════════════════════════════════
-- Community rosters: Career's roster files, shared in the game
-- ════════════════════════════════════════════════════════════════════════════
-- Career's IMPORT view (components/app/CommunityRosters.jsx, lib/communityRosters.js) lists the roster files players
-- have shared for a sport, most downloads first. Anyone can read the list and a file; a signed-in player can share
-- up to 20 of his own and rename, replace or delete only his own. The download count moves only through
-- increment_roster_download(), once per account or device.
--
-- The game checks every file with lib/customRosters.js validateRoster (types, lengths, the word filter, depth) before
-- it's shared and again before it's played; what's below is the second line: sizes, shape, the name's letters and the
-- worst words, the owner and his username set here and never taken from the game, and no way to write a count.
--
-- Safe to run more than once.

create extension if not exists pgcrypto;

create table if not exists public.community_rosters (
  id          uuid primary key default gen_random_uuid(),
  sport       text not null check (sport in ('nfl', 'nba')),
  name        text not null check (char_length(name) between 2 and 40),
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  owner_name  text not null default 'Guest',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  downloads   integer not null default 0 check (downloads >= 0),
  teams       integer not null default 0,
  players     integer not null default 0,
  size        integer not null default 0 check (size <= 1572864),
  roster      jsonb not null
);

create index if not exists community_rosters_rank on public.community_rosters (sport, downloads desc, created_at);
create index if not exists community_rosters_owner on public.community_rosters (owner);
create unique index if not exists community_rosters_one_name on public.community_rosters (owner, sport, lower(name));

-- who has counted as a download already (account id, or 'd:' + device id for a guest). Only the function below writes it
create table if not exists public.community_roster_downloads (
  roster_id  uuid not null references public.community_rosters (id) on delete cascade,
  who        text not null,
  at         timestamptz not null default now(),
  primary key (roster_id, who)
);

-- ── THE CHECKS, on every insert and update ───────────────────────────────────
create or replace function public.community_rosters_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  nm text;
  n int;
  uname text;
begin
  -- (increment_roster_download's own count change: nothing else moves, so nothing to check. Only that function, run
  -- as the table's owner, can set this; players can't write the downloads column at all)
  if tg_op = 'UPDATE' and current_setting('bap.roster_count', true) = 'on' then
    return new;
  end if;
  -- the name: spaces tidied, the file's letters only, and the worst words (the game's word filter is the full check)
  nm := btrim(regexp_replace(coalesce(new.name, ''), '\s+', ' ', 'g'));
  if char_length(nm) < 2 or char_length(nm) > 40 then
    raise exception 'A roster''s name is 2 to 40 characters.' using errcode = 'P0001';
  end if;
  if nm !~ '^[A-Za-z0-9À-ſ][A-Za-z0-9À-ſ'' .&-]*$' then
    raise exception 'A roster''s name can only use letters, numbers, spaces and . '' - &' using errcode = 'P0001';
  end if;
  if lower(translate(nm, '013457@$!', 'oieastasi')) ~ '(fuck|shit|bitch|cunt|nigg|faggot|whore|slut|pussy|penis|vagina|porn|hitler|retard|asshole|dickhead|cocksuck|jizz|dildo|molest|blowjob|rapist|pedoph)' then
    raise exception 'The roster''s name has a word this game does not allow.' using errcode = 'P0001';
  end if;
  new.name := nm;

  -- the file: its shape and size (validateRoster checks the rest)
  if jsonb_typeof(new.roster) <> 'object'
     or new.roster ->> 'format' is distinct from 'bap-roster'
     or new.roster -> 'v' is distinct from '1'::jsonb
     or new.roster ->> 'sport' is distinct from new.sport
     or jsonb_typeof(new.roster -> 'teams') is distinct from 'array'
     or jsonb_typeof(new.roster -> 'players') is distinct from 'array' then
    raise exception 'This is not a roster file for this sport.' using errcode = 'P0001';
  end if;
  new.teams := jsonb_array_length(new.roster -> 'teams');
  new.players := jsonb_array_length(new.roster -> 'players');
  new.size := octet_length(new.roster::text);
  if new.teams < 4 or new.teams > 40 or new.players > 3000 then
    raise exception 'A roster has 4 to 40 teams and 3,000 players at most.' using errcode = 'P0001';
  end if;
  if new.size > 1572864 then
    raise exception 'This file is over 1.5 MB.' using errcode = 'P0001';
  end if;

  if tg_op = 'INSERT' then
    if me is null then
      raise exception 'Sign in to share a roster.' using errcode = 'P0001';
    end if;
    new.owner := me;
    new.created_at := now();
    new.downloads := 0;
    select count(*) into n from public.community_rosters where owner = me;
    if n >= 20 then
      raise exception '20 rosters are shared already. Delete one to share another.' using errcode = 'P0001';
    end if;
  else
    -- (who made it, when, and its count never change here; the count moves only in increment_roster_download)
    new.owner := old.owner;
    new.created_at := old.created_at;
    new.downloads := old.downloads;
    new.sport := old.sport;
  end if;
  select username into uname from public.accounts where id = new.owner;
  new.owner_name := coalesce(nullif(btrim(uname), ''), 'Guest');
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists community_rosters_guard on public.community_rosters;
create trigger community_rosters_guard before insert or update on public.community_rosters
  for each row execute function public.community_rosters_guard();

-- ── WHO CAN DO WHAT ──────────────────────────────────────────────────────────
alter table public.community_rosters enable row level security;
alter table public.community_roster_downloads enable row level security;

-- (Supabase hands new tables to anon and authenticated in full: take it back, then give only these)
revoke all on public.community_rosters from anon, authenticated;
revoke all on public.community_roster_downloads from anon, authenticated;
grant select on public.community_rosters to anon, authenticated;
grant insert (sport, name, roster) on public.community_rosters to authenticated;
grant update (name, roster) on public.community_rosters to authenticated;
grant delete on public.community_rosters to authenticated;

drop policy if exists community_rosters_read on public.community_rosters;
create policy community_rosters_read on public.community_rosters for select to anon, authenticated using (true);

drop policy if exists community_rosters_insert on public.community_rosters;
create policy community_rosters_insert on public.community_rosters for insert to authenticated
  with check (owner = auth.uid());

drop policy if exists community_rosters_update on public.community_rosters;
create policy community_rosters_update on public.community_rosters for update to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists community_rosters_delete on public.community_rosters;
create policy community_rosters_delete on public.community_rosters for delete to authenticated
  using (owner = auth.uid());

-- ── A DOWNLOAD ───────────────────────────────────────────────────────────────
-- Counts once per account (signed in) or per device (a guest). Answers the roster's count after, or null for no
-- such roster.
create or replace function public.increment_roster_download(rid uuid, device text default null) returns integer
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  w text;
  n int;
  added int;
begin
  if me is not null then
    w := me::text;
  elsif device ~ '^[A-Za-z0-9-]{6,64}$' then
    w := 'd:' || device;
  else
    select downloads into n from public.community_rosters where id = rid;
    return n;
  end if;
  if not exists (select 1 from public.community_rosters where id = rid) then
    return null;
  end if;
  insert into public.community_roster_downloads (roster_id, who) values (rid, w)
    on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then
    -- (the guard trigger keeps downloads as it was on any other update)
    perform set_config('bap.roster_count', 'on', true);
    update public.community_rosters set downloads = downloads + 1 where id = rid returning downloads into n;
    perform set_config('bap.roster_count', 'off', true);
  else
    select downloads into n from public.community_rosters where id = rid;
  end if;
  return n;
end;
$$;

revoke all on function public.increment_roster_download(uuid, text) from public;
grant execute on function public.increment_roster_download(uuid, text) to anon, authenticated;
