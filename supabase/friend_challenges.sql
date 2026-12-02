-- Friend challenges (Profile → Friends → CHALLENGE; src/lib/challenge.js, live/src/challenge.js).
-- A 1v1 Compete between two friends: the same seeded spins for both (seed), each builds on his own phone, the live
-- server scores both builds from the real ratings (src/lib/competeCore.js scoreBuild) and the higher overall wins.
-- The phones only ever write: a new challenge (pending), and the status (accept, decline, cancel). The builds, the
-- overalls, the winner and the ratings are written by the live server with the service key.
-- Run once in the Supabase SQL editor. (Checked 12-02: the table does not exist live yet.)

create table if not exists public.friend_challenges (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references auth.users(id) on delete cascade,
  from_username text,
  to_id uuid not null references auth.users(id) on delete cascade,
  to_username text,
  sport text not null default 'nfl',
  pos text not null,
  seed text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'done')),
  from_build jsonb, to_build jsonb,
  from_ovr int, to_ovr int,
  from_at timestamptz, to_at timestamptz,
  winner_id uuid,
  from_rating int, to_rating int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create index if not exists friend_challenges_to on public.friend_challenges (to_id, created_at desc);
create index if not exists friend_challenges_from on public.friend_challenges (from_id, created_at desc);

alter table public.friend_challenges enable row level security;

-- the two players see it
drop policy if exists fc_read on public.friend_challenges;
create policy fc_read on public.friend_challenges for select to authenticated
  using (auth.uid() = from_id or auth.uid() = to_id);

-- a challenge is sent by its own player, to a friend (an accepted friend_requests row either way)
drop policy if exists fc_send on public.friend_challenges;
create policy fc_send on public.friend_challenges for insert to authenticated
  with check (
    auth.uid() = from_id and status = 'pending'
    and exists (select 1 from public.friend_requests f where f.status = 'accepted'
      and ((f.from_id = from_id and f.to_id = to_id) or (f.from_id = to_id and f.to_id = from_id)))
  );

-- the status only: the friend accepts or declines a pending one, the sender cancels his own
drop policy if exists fc_answer on public.friend_challenges;
create policy fc_answer on public.friend_challenges for update to authenticated
  using ((auth.uid() = to_id or auth.uid() = from_id) and status = 'pending')
  with check ((auth.uid() = to_id and status in ('accepted', 'declined')) or (auth.uid() = from_id and status = 'cancelled'));

-- the columns a phone may write at all (the builds, overalls, winner and ratings are the server's)
revoke insert, update on public.friend_challenges from authenticated, anon;
grant select on public.friend_challenges to authenticated;
grant insert (from_id, from_username, to_id, to_username, sport, pos, seed) on public.friend_challenges to authenticated;
grant update (status, updated_at) on public.friend_challenges to authenticated;
