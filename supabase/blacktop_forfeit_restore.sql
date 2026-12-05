-- RAN Dec 5 2026: the ratings came back. DO NOT RUN AGAIN (it would add them a second time). Its deletes did nothing
-- (the result guard turns away deletes from the SQL editor): blacktop_forfeit_cleanup.sql takes the rows off.
-- Blacktop 1v1: forfeits the server booked on a two-minute loop, Dec 2 to Dec 5 2026 (9 accounts).
-- Each player keeps the first forfeit of his run; the repeats come off his record and their -20s come back,
-- never past his own best rating. Run once in the Supabase SQL editor.
begin;
update public.online_ratings set rating = least(best, rating + 80), played = greatest(0, played - 4) where user_id = 'ffcd4a0b-89e2-43e1-a135-0054fecdb31c';
delete from public.vs_results where user_id = 'ffcd4a0b-89e2-43e1-a135-0054fecdb31c' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-03T18:12:35.695967+00:00' and created_at <= '2026-12-03T18:18:35.783061+00:00';
update public.online_ratings set rating = least(best, rating + 140), played = greatest(0, played - 7) where user_id = 'f4070e9b-b33a-4af0-a520-009a774039bc';
delete from public.vs_results where user_id = 'f4070e9b-b33a-4af0-a520-009a774039bc' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-02T13:11:34.081506+00:00' and created_at <= '2026-12-02T13:23:34.168802+00:00';
update public.online_ratings set rating = least(best, rating + 360), played = greatest(0, played - 18) where user_id = '6933f354-486d-4ea3-97bd-83caab029982';
delete from public.vs_results where user_id = '6933f354-486d-4ea3-97bd-83caab029982' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-05T00:41:05.32113+00:00' and created_at <= '2026-12-05T01:15:05.231949+00:00';
update public.online_ratings set rating = least(best, rating + 100), played = greatest(0, played - 5) where user_id = '92fffe70-f04a-4b68-9da8-af60cba30f8c';
delete from public.vs_results where user_id = '92fffe70-f04a-4b68-9da8-af60cba30f8c' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-03T17:17:56.891222+00:00' and created_at <= '2026-12-03T17:25:58.229181+00:00';
update public.online_ratings set rating = least(best, rating + 80), played = greatest(0, played - 4) where user_id = '4e4af789-6df9-4980-9b5c-db4ad245447f';
delete from public.vs_results where user_id = '4e4af789-6df9-4980-9b5c-db4ad245447f' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-03T18:12:35.707532+00:00' and created_at <= '2026-12-03T18:18:35.705389+00:00';
update public.online_ratings set rating = least(best, rating + 1040), played = greatest(0, played - 52) where user_id = 'a1c969cf-ed35-422f-8c57-e64c5df619dc';
delete from public.vs_results where user_id = 'a1c969cf-ed35-422f-8c57-e64c5df619dc' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-03T21:30:25.385054+00:00' and created_at <= '2026-12-03T23:12:25.184055+00:00';
update public.online_ratings set rating = least(best, rating + 1040), played = greatest(0, played - 52) where user_id = '9973cb4d-31bb-49e7-99d0-b895aa0b1aa0';
delete from public.vs_results where user_id = '9973cb4d-31bb-49e7-99d0-b895aa0b1aa0' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-03T21:30:25.392404+00:00' and created_at <= '2026-12-03T23:12:25.172623+00:00';
update public.online_ratings set rating = least(best, rating + 120), played = greatest(0, played - 6) where user_id = 'db38b0f4-6362-48d4-939e-edfb55a1d78f';
delete from public.vs_results where user_id = 'db38b0f4-6362-48d4-939e-edfb55a1d78f' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-04T16:48:08.529291+00:00' and created_at <= '2026-12-04T16:58:08.619191+00:00';
update public.online_ratings set rating = least(best, rating + 80), played = greatest(0, played - 4) where user_id = 'ff09b683-f3ba-4145-8428-c729b5a57061';
delete from public.vs_results where user_id = 'ff09b683-f3ba-4145-8428-c729b5a57061' and result = 'forfeit' and match_type = '1v1' and created_at >= '2026-12-04T15:11:08.002319+00:00' and created_at <= '2026-12-04T15:17:08.25363+00:00';
commit;
