-- Soccer seasons never reach simulations (owner 12-02: soccer's records all OPEN; 0 rows for soccer-classic /
-- soccer-all-time, while soccer Salary Cap plays save). This tries one soccer season row the way the live server
-- saves it (service role, the player's id in x-bap-user), undoes it, and lists in one table: the insert's result or
-- its error, the guard's game count, the rules and triggers on simulations. Changes nothing.
-- Run in the Supabase SQL editor and send back the output.
create temp table if not exists soccer_check (k text, msg text);
delete from soccer_check;

do $$
declare
  uid uuid := (select id from public.accounts limit 1);
  n int;
  msg text;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.headers', json_build_object('x-bap-user', uid::text)::text, true);
  begin
    insert into public.simulations (user_id, username, ovr, archetype, game_mode, position, wins, losses,
      season_comp_pct, champion, playoffs, season_tds, season_ints, ppg, season_rating, season_pass_yds,
      finals_opp, finals_series, season_award, team_short, build)
    values (uid, 'soccer-check', 86, 'Star', 'soccer-classic', 'st', 6, 1, 1, false, true, 9, 4, 7.4, 7.4, 720,
      null, null, null, 'ARS', '{"pace":{"number":9}}'::jsonb);
    get diagnostics n = row_count;
    msg := format('%s row(s) saved (0 = a trigger dropped it silently)', n);
    raise exception 'undo the test row';
  exception when others then
    if sqlerrm <> 'undo the test row' then msg := format('ERROR: %s (%s)', sqlerrm, sqlstate); end if;
  end;
  insert into soccer_check values ('1 insert', msg);
end $$;

insert into soccer_check
select '2 guard', substring(pg_get_functiondef(p.oid) from 'games :=[^;]*;')
from pg_proc p where p.proname = 'guard_result_row';

insert into soccer_check
select '3 rule ' || conname, pg_get_constraintdef(oid)
from pg_constraint where conrelid = 'public.simulations'::regclass and contype in ('c', 'u');

insert into soccer_check
select '4 trigger ' || tgname, p.proname
from pg_trigger t join pg_proc p on p.oid = t.tgfoid
where t.tgrelid = 'public.simulations'::regclass and not t.tgisinternal;

select * from soccer_check order by k;
