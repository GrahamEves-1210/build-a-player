-- The review screen's count (AppReview.jsx, owner 12-15): how many feedback messages players have sent. Only the
-- number is exposed; the feedback itself stays private (feedback.sql has no SELECT policy). Run once. Safe to run again.
create or replace function public.feedback_count()
returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from public.feedback;
$$;
revoke all on function public.feedback_count() from public;
grant execute on function public.feedback_count() to anon, authenticated;
