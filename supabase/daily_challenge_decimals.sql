-- Daily Challenge tie-breaker: the build's OVR to one decimal (97.4), next to the whole OVR.
-- The board orders by ovr, then ovr_exact (nulls last), then the earlier post (src/lib/boards.js
-- dailyBoard, src/lib/progress.js fetchDailyBoard). ovr_exact always rounds to ovr
-- (src/lib/verifyCore.js dailyExact), so this is the same as ordering by ovr_exact, except that a
-- row without it (posted before this ran) still sits with its whole OVR instead of under everyone.
-- The live worker (live/src/submit.js) and the game write it; both save without it until this runs.
-- Safe to run more than once. Supabase → SQL Editor → New query → paste → Run.

alter table public.daily_challenge_results
  add column if not exists ovr_exact numeric(4,1);

create index if not exists daily_challenge_board_exact_idx
  on public.daily_challenge_results (day, ovr desc, ovr_exact desc nulls last, created_at);

-- PostgREST picks up the new column right away
notify pgrst, 'reload schema';
