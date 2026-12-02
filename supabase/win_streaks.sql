-- ════════════════════════════════════════════════════════════════════════════
-- Online win streaks, booked by the live server (owner 12-02)
-- ════════════════════════════════════════════════════════════════════════════
-- Each player's current run of wins in a row in the Trait Auction and in Blacktop (every size, King of the Hill
-- included). The live server books every result itself (live/src/streak.js) through bump_streak(), which only the
-- server can call: a win adds one, a loss or a forfeit puts it back to 0. Anyone can read them (the lobbies show an
-- opponent's flame from 3 in a row; the auction menu shows your own). Until this is run, every streak reads 0 and
-- nothing else changes.
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.online_streaks (
  user_id    uuid not null references auth.users (id) on delete cascade,
  mode       text not null check (mode in ('auction', 'blacktop')),
  streak     int  not null default 0,
  best       int  not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, mode)
);

alter table public.online_streaks enable row level security;
drop policy if exists "read online streaks" on public.online_streaks;
create policy "read online streaks" on public.online_streaks for select to anon, authenticated using (true);
revoke insert, update, delete on public.online_streaks from anon, authenticated;
grant select on public.online_streaks to anon, authenticated;

create or replace function public.bump_streak(p_user uuid, p_mode text, p_won boolean)
returns table (streak int, best int)
language plpgsql security definer set search_path = public as $$
begin
  if p_mode not in ('auction', 'blacktop') then return; end if;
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
