-- Soccer Career's Ballon d'Or board (Ranks → Records → Soccer → CAREER: "Most Ballon d'Or Wins").
-- One public row per career: its Ballon d'Or wins and seasons. The careers table stays owner-only; the game
-- writes this row alongside the career's cloud save (src/lib/careerCloud.js pushBallons) and the board reads it
-- (src/lib/boards.js ballonBoard). Until this is run the board shows empty. Safe to re-run.
-- Run once in Supabase → SQL Editor → New query → paste → Run.

create table if not exists public.career_ballons (
  user_id     uuid not null references auth.users (id) on delete cascade,
  career      text not null check (char_length(career) between 1 and 40),   -- the career's seed (one per career)
  username    text check (char_length(username) <= 60),
  ballons     smallint not null default 0 check (ballons between 0 and 25),
  seasons     smallint not null default 0 check (seasons between 0 and 30),
  updated_at  timestamptz not null default now(),
  primary key (user_id, career)
);

alter table public.career_ballons enable row level security;

grant select on public.career_ballons to anon, authenticated;
grant insert, update on public.career_ballons to authenticated;

-- Everyone can read the board
drop policy if exists "read ballon board" on public.career_ballons;
create policy "read ballon board" on public.career_ballons
  for select to anon, authenticated using (true);

-- Signed-in players write their own careers' rows only
drop policy if exists "post own ballons" on public.career_ballons;
create policy "post own ballons" on public.career_ballons
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "update own ballons" on public.career_ballons;
create policy "update own ballons" on public.career_ballons
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- A count never goes down (an older copy of the career saved from another device)
create or replace function public.career_ballons_keep_best() returns trigger
language plpgsql as $$
begin
  new.ballons := greatest(old.ballons, new.ballons);
  new.seasons := greatest(old.seasons, new.seasons);
  return new;
end $$;

drop trigger if exists career_ballons_keep_best on public.career_ballons;
create trigger career_ballons_keep_best before update on public.career_ballons
  for each row execute function public.career_ballons_keep_best();

create index if not exists career_ballons_board_idx
  on public.career_ballons (ballons desc, seasons, updated_at);

-- ── PART 2 (run on its own after part 1) ──
-- Fill it from the soccer careers already saved (signed-in players' cloud copies; sandbox careers left out).
-- Each row is checked before its seasons are read (some rows hold other saves), and a career saved in two rows
-- counts once, at its best
with soc as (
  select c.user_id, left(coalesce(c.data->>'seed', c.sport), 40) as career, c.updated_at,
         case when jsonb_typeof(c.data->'seasons') = 'array' then c.data->'seasons' else '[]'::jsonb end as seasons
  from public.careers c
  where c.sport in ('soccer', 'soccer#1', 'soccer#2')   -- the row key first: only soccer saves get opened
    and c.data->>'sport' = 'soccer'
    and coalesce(c.data->>'sandbox', '') <> 'true'
), counted as (
  select user_id, career,
         max(least(25, (select count(*) from jsonb_array_elements(seasons) s where jsonb_typeof(s) = 'object' and s->>'award' = 'true')))::smallint as ballons,
         max(least(30, jsonb_array_length(seasons)))::smallint as seasons,
         max(updated_at) as updated_at
  from soc
  group by user_id, career
)
insert into public.career_ballons (user_id, career, username, ballons, seasons, updated_at)
select k.user_id, k.career, left(a.username, 60), k.ballons, k.seasons, k.updated_at
from counted k
left join public.accounts a on a.id = k.user_id
where k.ballons > 0
on conflict (user_id, career) do update
  set ballons = greatest(public.career_ballons.ballons, excluded.ballons),
      seasons = greatest(public.career_ballons.seasons, excluded.seasons);

-- Have the API see the new table right away
notify pgrst, 'reload schema';
