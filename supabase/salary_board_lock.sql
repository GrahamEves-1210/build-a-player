-- ════════════════════════════════════════════════════════════════════════════
-- Salary Cap boards: only the live server freezes a day's board, and only the
-- live server saves plays (checked against that board)
-- ════════════════════════════════════════════════════════════════════════════
-- Run AFTER the live worker is redeployed (live/src/salaryBoard.js: GET /api/salary-board,
-- and submit.js checking daily plays against the frozen board only) and the site is pushed.
-- Before that, older clients still freeze boards and save plays themselves.
--
-- Part 1 locks the tables. Part 2 (read only) lists the damage. Part 3 (OPTIONAL) deletes it.
-- Safe to run again. Tables that don't exist on this database are skipped.
-- To undo part 1 (if the live server is down for long): grant insert on <table> to authenticated;

set statement_timeout = '5min';

-- ── Part 1: lock ────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  -- the boards: read by anyone, written only by the server (service role)
  foreach t in array array['qb_salary_cap_grids', 'salary_cap_grids', 'soccer_salary_cap_grids', 'baseball_salary_cap_grids'] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke insert, update, delete on public.%I from anon, authenticated', t);
    end if;
  end loop;
  -- the plays: saved only by the server, after its check
  foreach t in array array['qb_salary_cap_plays', 'qb_salary_infinite_plays', 'salary_cap_plays', 'salary_infinite_plays',
                           'soccer_salary_cap_plays', 'soccer_salary_infinite_plays', 'baseball_salary_cap_plays', 'baseball_salary_infinite_plays'] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke insert on public.%I from anon, authenticated', t);
    end if;
  end loop;
end $$;

-- ── Part 2: the damage (read only) ──────────────────────────────────────────
-- Daily plays from the last 14 days whose picks aren't all on that day's frozen board.
-- (A day with no frozen board isn't listed: there's nothing to check it against.)
create or replace function pg_temp.salary_off_board(days int default 14)
returns table (board text, date_str text, user_id uuid, username text, overall_score numeric, off_board text)
language plpgsql as $$
declare pair text[];
begin
  foreach pair slice 1 in array array[['qb', 'qb_salary_cap_plays', 'qb_salary_cap_grids'],
                                      ['basketball', 'salary_cap_plays', 'salary_cap_grids'],
                                      ['soccer', 'soccer_salary_cap_plays', 'soccer_salary_cap_grids'],
                                      ['baseball', 'baseball_salary_cap_plays', 'baseball_salary_cap_grids']] loop
    if to_regclass('public.' || pair[2]) is null or to_regclass('public.' || pair[3]) is null then continue; end if;
    return query execute format($q$
      select %L::text, p.date_str::text, p.user_id, (to_jsonb(p) ->> 'username')::text, p.overall_score::numeric,
             string_agg(pk ->> 'name', ', ')::text
      from public.%I p
      join public.%I g on g.date_str = p.date_str
      cross join lateral jsonb_array_elements(p.picks) pk
      where p.date_str >= to_char((now() at time zone 'America/New_York')::date - $1, 'YYYY-MM-DD')
        and not exists (select 1 from jsonb_array_elements(g.grid) col, jsonb_array_elements(col) cell
                        where cell ->> 'name' = pk ->> 'name')
      group by p.ctid, p.date_str, p.user_id, to_jsonb(p) ->> 'username', p.overall_score
    $q$, pair[1], pair[2], pair[3]) using days;
  end loop;
end $$;

-- every off-board play (the off_board column names the picks that weren't on the day's board)
select * from pg_temp.salary_off_board(14) order by board, date_str desc, overall_score desc;
-- how many a day
select board, date_str, count(*) as off_board_plays from pg_temp.salary_off_board(14) group by 1, 2 order by 1, 2 desc;

-- ── Part 3: OPTIONAL cleanup ────────────────────────────────────────────────
-- Deletes the plays Part 2 lists. Look at Part 2 first. guard_result_row (result_guards.sql)
-- blocks deletes from the SQL editor, so it's switched off around the delete and back on after.
-- To run it, remove the /* and */ lines.
/*
do $$
declare pair text[]; has_guard boolean; n int;
begin
  foreach pair slice 1 in array array[['qb_salary_cap_plays', 'qb_salary_cap_grids'],
                                      ['salary_cap_plays', 'salary_cap_grids'],
                                      ['soccer_salary_cap_plays', 'soccer_salary_cap_grids'],
                                      ['baseball_salary_cap_plays', 'baseball_salary_cap_grids']] loop
    if to_regclass('public.' || pair[1]) is null or to_regclass('public.' || pair[2]) is null then continue; end if;
    select exists (select 1 from pg_trigger where tgname = 'guard_result_row' and tgrelid = ('public.' || pair[1])::regclass) into has_guard;
    if has_guard then execute format('alter table public.%I disable trigger guard_result_row', pair[1]); end if;
    execute format($q$
      delete from public.%I p
      using public.%I g
      where g.date_str = p.date_str
        and p.date_str >= to_char((now() at time zone 'America/New_York')::date - 14, 'YYYY-MM-DD')
        and exists (select 1 from jsonb_array_elements(p.picks) pk
                    where not exists (select 1 from jsonb_array_elements(g.grid) col, jsonb_array_elements(col) cell
                                      where cell ->> 'name' = pk ->> 'name'))
    $q$, pair[1], pair[2]);
    get diagnostics n = row_count;
    if has_guard then execute format('alter table public.%I enable trigger guard_result_row', pair[1]); end if;
    raise notice '%: % off-board plays deleted', pair[1], n;
  end loop;
end $$;
*/
