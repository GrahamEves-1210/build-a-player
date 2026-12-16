-- ════════════════════════════════════════════════════════════════════════════
-- SIXTY FEET: the online baseball duel (live/src/sixtyRoom.js books every game here, with the service key)
-- ════════════════════════════════════════════════════════════════════════════
-- 1. online_streaks: the mode check takes 'sixty' too (and bump_streak with it)
-- 2. sixty_games: one row a game (code unique, so a game books once); anyone can read them (recent games, H2H)
-- 3. sixty_stats: each account's career batting and pitching line in the duel (the HR and K boards, the stat table):
--    batting PA AB H 2B 3B HR BB K RBI and the reads (guesses, the pitch right, the spot right, both); pitching BF,
--    outs, H R ER BB K HR allowed and the reads against him; games, wins, losses
-- 4. book_sixty_game(p): the game row and both players' lines, in one call. Service key only
-- 5. sixty_h2h(a, b): the series between two accounts (the intro's "LEADS 3-1" / FIRST MEETING); sixty_card(user):
--    his two career lines, W, L and his streak in one row (the menu's stat table)
-- 6. mode_weekly(mode, monday) and pay_mode_weekly(mode, monday, prizes): the weekly board by online rating gained in
--    one mode, and its top-3 prizes as coin_purchases rows (source 'sxweek' for sixty, ref '<mode>week:<monday>:<place>').
--    blacktop_weekly / pay_blacktop_weekly stay as they are
-- 7. sixty_flags: the anti-cheat flags (a timing spread too tight to be a person, a meter perfect 95% of the time),
--    for a person to look at; nothing acts on them on its own
-- Needs (already run on the live DB): online_rating.sql, win_streaks.sql, blacktop_weekly.sql (rating_changes,
-- bump_rating_mode), coin_purchases.sql (coin_purchases.ref unique). Check rating_changes and coin_purchases.ref exist
-- first. vs_results rows with match_type 'sixty' go through result_guards.sql like every other (the day cap applies).
-- Run once in the Supabase SQL editor. Safe to run again.

-- ── 1. streaks ─────────────────────────────────────────────────────────────
alter table public.online_streaks drop constraint if exists online_streaks_mode_check;
alter table public.online_streaks add constraint online_streaks_mode_check check (mode in ('auction', 'blacktop', 'sixty'));

create or replace function public.bump_streak(p_user uuid, p_mode text, p_won boolean)
returns table (streak int, best int)
language plpgsql security definer set search_path = public as $$
begin
  if p_mode not in ('auction', 'blacktop', 'sixty') then return; end if;
  insert into public.online_streaks (user_id, mode, streak, best)
       values (p_user, p_mode, case when p_won then 1 else 0 end, case when p_won then 1 else 0 end)
  on conflict (user_id, mode) do update
       set streak = case when p_won then least(999, public.online_streaks.streak + 1) else 0 end,
           best = greatest(public.online_streaks.best, case when p_won then least(999, public.online_streaks.streak + 1) else 0 end),
           updated_at = now();
  return query select s.streak, s.best from public.online_streaks s where s.user_id = p_user and s.mode = p_mode;
end;
$$;
revoke all on function public.bump_streak(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.bump_streak(uuid, text, boolean) to service_role;

-- ── 2. the games ───────────────────────────────────────────────────────────
create table if not exists public.sixty_games (
  id          bigint generated always as identity primary key,
  code        text not null unique,
  rules_v     int  not null default 1,
  home_uid    uuid references auth.users (id) on delete set null,
  away_uid    uuid references auth.users (id) on delete set null,
  home_name   text not null default 'Guest',
  away_name   text not null default 'Guest',
  home_runs   int  not null default 0,
  away_runs   int  not null default 0,
  innings     int  not null default 2,
  line        jsonb,
  box         jsonb,
  cards       jsonb,
  plays       jsonb,
  winner_uid  uuid,
  ended       text not null check (ended in ('final', 'walkoff', 'forfeit', 'walkout', 'cap')),
  farm        boolean not null default false,
  secret      text,
  created_at  timestamptz not null default now()
);
create index if not exists sixty_games_home on public.sixty_games (home_uid);
create index if not exists sixty_games_away on public.sixty_games (away_uid);
create index if not exists sixty_games_at   on public.sixty_games (created_at);
alter table public.sixty_games enable row level security;
drop policy if exists "read sixty games" on public.sixty_games;
create policy "read sixty games" on public.sixty_games for select to anon, authenticated using (true);
revoke insert, update, delete on public.sixty_games from anon, authenticated;
-- (the roll secret is only for checking a replay; anyone may read it once the game is booked, as the room sends it)
grant select on public.sixty_games to anon, authenticated;

-- ── 3. career lines ────────────────────────────────────────────────────────
create table if not exists public.sixty_stats (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  pa int not null default 0, ab int not null default 0, h int not null default 0, hr int not null default 0,
  bb int not null default 0, k int not null default 0, rbi int not null default 0,
  bf int not null default 0, outs int not null default 0, k_p int not null default 0, bb_p int not null default 0,
  r_p int not null default 0, hr_p int not null default 0,
  games int not null default 0, wins int not null default 0,
  updated_at timestamptz not null default now()
);
-- (the read numbers, the extra-base hits, earned runs, hits allowed and losses: RULES_V 2's box)
alter table public.sixty_stats add column if not exists b2     int not null default 0;
alter table public.sixty_stats add column if not exists b3     int not null default 0;
alter table public.sixty_stats add column if not exists g      int not null default 0;   -- his guesses
alter table public.sixty_stats add column if not exists gp     int not null default 0;   -- the pitch right
alter table public.sixty_stats add column if not exists gs     int not null default 0;   -- the spot right
alter table public.sixty_stats add column if not exists gb     int not null default 0;   -- both
alter table public.sixty_stats add column if not exists h_p    int not null default 0;   -- hits allowed
alter table public.sixty_stats add column if not exists er_p   int not null default 0;   -- earned runs
alter table public.sixty_stats add column if not exists g_p    int not null default 0;   -- hitters' guesses against him
alter table public.sixty_stats add column if not exists gp_p   int not null default 0;
alter table public.sixty_stats add column if not exists gs_p   int not null default 0;
alter table public.sixty_stats add column if not exists gb_p   int not null default 0;
alter table public.sixty_stats add column if not exists losses int not null default 0;
alter table public.sixty_stats enable row level security;
drop policy if exists "read sixty stats" on public.sixty_stats;
create policy "read sixty stats" on public.sixty_stats for select to anon, authenticated using (true);
revoke insert, update, delete on public.sixty_stats from anon, authenticated;
grant select on public.sixty_stats to anon, authenticated;

-- ── 4. booking ─────────────────────────────────────────────────────────────
-- p: { code, rules_v, ended, farm, home_uid, away_uid, home_name, away_name, home_runs, away_runs, innings, winner_uid,
--      line, box, cards, plays, secret, lines: [{ uid, won, lost, bat: { pa, ab, h, b2, b3, hr, bb, k, rbi, g, gp, gs, gb },
--      pit: { bf, outs, h, r, er, bb, k, hr, g, gp, gs, gb } }] }
-- Returns true when the game was booked now, false when its code was already in (nothing changes the second time).
create or replace function public.book_sixty_game(p jsonb)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  l jsonb;
  u uuid;
begin
  insert into public.sixty_games (code, rules_v, home_uid, away_uid, home_name, away_name, home_runs, away_runs, innings,
                                  line, box, cards, plays, winner_uid, ended, farm, secret)
       values (left(p->>'code', 12), coalesce((p->>'rules_v')::int, 1), nullif(p->>'home_uid', '')::uuid, nullif(p->>'away_uid', '')::uuid,
               left(coalesce(p->>'home_name', 'Guest'), 24), left(coalesce(p->>'away_name', 'Guest'), 24),
               coalesce((p->>'home_runs')::int, 0), coalesce((p->>'away_runs')::int, 0), coalesce((p->>'innings')::int, 2),
               p->'line', p->'box', p->'cards', p->'plays', nullif(p->>'winner_uid', '')::uuid, p->>'ended',
               coalesce((p->>'farm')::boolean, false), left(p->>'secret', 64))
  on conflict (code) do nothing;
  if not found then return false; end if;
  for l in select * from jsonb_array_elements(coalesce(p->'lines', '[]'::jsonb)) loop
    u := nullif(l->>'uid', '')::uuid;
    continue when u is null or not exists (select 1 from auth.users where id = u);
    insert into public.sixty_stats as s (user_id, pa, ab, h, b2, b3, hr, bb, k, rbi, g, gp, gs, gb,
                                         bf, outs, h_p, k_p, bb_p, r_p, er_p, hr_p, g_p, gp_p, gs_p, gb_p, games, wins, losses)
         values (u,
                 coalesce((l->'bat'->>'pa')::int, 0), coalesce((l->'bat'->>'ab')::int, 0), coalesce((l->'bat'->>'h')::int, 0),
                 coalesce((l->'bat'->>'b2')::int, 0), coalesce((l->'bat'->>'b3')::int, 0), coalesce((l->'bat'->>'hr')::int, 0),
                 coalesce((l->'bat'->>'bb')::int, 0), coalesce((l->'bat'->>'k')::int, 0), coalesce((l->'bat'->>'rbi')::int, 0),
                 coalesce((l->'bat'->>'g')::int, 0), coalesce((l->'bat'->>'gp')::int, 0), coalesce((l->'bat'->>'gs')::int, 0),
                 coalesce((l->'bat'->>'gb')::int, 0),
                 coalesce((l->'pit'->>'bf')::int, 0), coalesce((l->'pit'->>'outs')::int, 0), coalesce((l->'pit'->>'h')::int, 0),
                 coalesce((l->'pit'->>'k')::int, 0), coalesce((l->'pit'->>'bb')::int, 0), coalesce((l->'pit'->>'r')::int, 0),
                 coalesce((l->'pit'->>'er')::int, coalesce((l->'pit'->>'r')::int, 0)), coalesce((l->'pit'->>'hr')::int, 0),
                 coalesce((l->'pit'->>'g')::int, 0), coalesce((l->'pit'->>'gp')::int, 0), coalesce((l->'pit'->>'gs')::int, 0),
                 coalesce((l->'pit'->>'gb')::int, 0),
                 1, case when (l->>'won')::boolean then 1 else 0 end, case when (l->>'lost')::boolean then 1 else 0 end)
    on conflict (user_id) do update set
         pa = s.pa + excluded.pa, ab = s.ab + excluded.ab, h = s.h + excluded.h, b2 = s.b2 + excluded.b2, b3 = s.b3 + excluded.b3,
         hr = s.hr + excluded.hr, bb = s.bb + excluded.bb, k = s.k + excluded.k, rbi = s.rbi + excluded.rbi,
         g = s.g + excluded.g, gp = s.gp + excluded.gp, gs = s.gs + excluded.gs, gb = s.gb + excluded.gb,
         bf = s.bf + excluded.bf, outs = s.outs + excluded.outs, h_p = s.h_p + excluded.h_p, k_p = s.k_p + excluded.k_p,
         bb_p = s.bb_p + excluded.bb_p, r_p = s.r_p + excluded.r_p, er_p = s.er_p + excluded.er_p, hr_p = s.hr_p + excluded.hr_p,
         g_p = s.g_p + excluded.g_p, gp_p = s.gp_p + excluded.gp_p, gs_p = s.gs_p + excluded.gs_p, gb_p = s.gb_p + excluded.gb_p,
         games = s.games + 1, wins = s.wins + excluded.wins, losses = s.losses + excluded.losses, updated_at = now();
  end loop;
  return true;
end;
$$;
revoke all on function public.book_sixty_game(jsonb) from public, anon, authenticated;
grant execute on function public.book_sixty_game(jsonb) to service_role;

-- ── 5. head to head ────────────────────────────────────────────────────────
create or replace function public.sixty_h2h(a uuid, b uuid)
returns table (a_wins int, b_wins int, games int)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where winner_uid = a)::int, count(*) filter (where winner_uid = b)::int, count(*)::int
    from public.sixty_games
   where (home_uid = a and away_uid = b) or (home_uid = b and away_uid = a);
$$;
revoke all on function public.sixty_h2h(uuid, uuid) from public;
grant execute on function public.sixty_h2h(uuid, uuid) to anon, authenticated;

-- his card on the menu: the two career lines (as jsonb, the box's own keys: batting pa ab h b2 b3 hr bb k rbi g gp gs gb;
-- pitching bf outs h r er bb k hr g gp gs gb), W, L, his streak and best streak. One row, zeros for a player with no
-- games yet. AVG = h/ab, READ = gp/g, IP = outs/3, ERA = er*27/outs, FOOLED = (g-gp)/g
create or replace function public.sixty_card(p_user uuid)
returns table (batting jsonb, pitching jsonb, games int, wins int, losses int, streak int, best int)
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('pa', coalesce(s.pa, 0), 'ab', coalesce(s.ab, 0), 'h', coalesce(s.h, 0), 'b2', coalesce(s.b2, 0),
                            'b3', coalesce(s.b3, 0), 'hr', coalesce(s.hr, 0), 'bb', coalesce(s.bb, 0), 'k', coalesce(s.k, 0),
                            'rbi', coalesce(s.rbi, 0), 'g', coalesce(s.g, 0), 'gp', coalesce(s.gp, 0), 'gs', coalesce(s.gs, 0),
                            'gb', coalesce(s.gb, 0)),
         jsonb_build_object('bf', coalesce(s.bf, 0), 'outs', coalesce(s.outs, 0), 'h', coalesce(s.h_p, 0), 'r', coalesce(s.r_p, 0),
                            'er', coalesce(s.er_p, 0), 'bb', coalesce(s.bb_p, 0), 'k', coalesce(s.k_p, 0), 'hr', coalesce(s.hr_p, 0),
                            'g', coalesce(s.g_p, 0), 'gp', coalesce(s.gp_p, 0), 'gs', coalesce(s.gs_p, 0), 'gb', coalesce(s.gb_p, 0)),
         coalesce(s.games, 0), coalesce(s.wins, 0), coalesce(s.losses, 0), coalesce(o.streak, 0), coalesce(o.best, 0)
    from (select p_user as id) u
    left join public.sixty_stats s on s.user_id = u.id
    left join public.online_streaks o on o.user_id = u.id and o.mode = 'sixty';
$$;
revoke all on function public.sixty_card(uuid) from public;
grant execute on function public.sixty_card(uuid) to anon, authenticated;

-- ── 6. the weekly board, any mode ──────────────────────────────────────────
create or replace function public.mode_weekly(p_mode text, p_start date)
returns table (user_id uuid, username text, gain int, games int)
language sql stable security definer set search_path = public as $$
  select c.user_id, max(a.username), sum(c.delta)::int, count(*)::int
    from public.rating_changes c
    left join public.accounts a on a.id = c.user_id
   where c.mode = p_mode
     and c.at >= (p_start::timestamp at time zone 'America/New_York')
     and c.at <  ((p_start + 7)::timestamp at time zone 'America/New_York')
   group by c.user_id
   order by sum(c.delta) desc, count(*) asc, max(c.at) asc
   limit 50;
$$;
revoke all on function public.mode_weekly(text, date) from public;
grant execute on function public.mode_weekly(text, date) to anon, authenticated;

-- p_prize: the top 3's coins (keep in step with SXW_COINS in src/lib/sixty/tune.js and src/lib/sixtyWeek.js)
create or replace function public.pay_mode_weekly(p_mode text, p_start date, p_prize int[])
returns int
language plpgsql security definer set search_path = public as $$
declare
  x record;
  i int := 0;
  n int := 0;
  src text := case p_mode when 'sixty' then 'sxweek' else left(p_mode, 12) || 'week' end;
begin
  if p_mode not in ('sixty') then return 0; end if;                                          -- (Blacktop pays through its own)
  if extract(isodow from p_start) <> 1 then return 0; end if;                                -- a Monday only
  if ((p_start + 7)::timestamp at time zone 'America/New_York') > now() then return 0; end if;    -- the week is over
  for x in select * from public.mode_weekly(p_mode, p_start) loop
    i := i + 1;
    exit when i > least(3, coalesce(array_length(p_prize, 1), 0)) or x.gain <= 0;
    insert into public.coin_purchases (user_id, coins, source, pack, ref)
         values (x.user_id, greatest(0, least(10000, p_prize[i])), src, p_mode || 'week-' || p_start || '-' || i, p_mode || 'week:' || p_start || ':' || i)
    on conflict (ref) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end;
$$;
revoke all on function public.pay_mode_weekly(text, date, int[]) from public, anon, authenticated;
grant execute on function public.pay_mode_weekly(text, date, int[]) to service_role;

-- ── 7. flags ───────────────────────────────────────────────────────────────
create table if not exists public.sixty_flags (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  kind     text not null check (kind in ('timing', 'meter')),
  detail   jsonb,
  at       timestamptz not null default now()
);
create index if not exists sixty_flags_user on public.sixty_flags (user_id, at);
alter table public.sixty_flags enable row level security;
revoke all on public.sixty_flags from anon, authenticated;
