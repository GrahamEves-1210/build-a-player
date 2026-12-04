-- ════════════════════════════════════════════════════════════════════════════
-- The daily Trait Auction tournament (live/src/tourney.js)
-- ════════════════════════════════════════════════════════════════════════════
-- Safe to run more than once. Nothing here is needed for the tournament to run:
--   • The champion's prize goes in as a coin_purchases row (source 'tourney', ref 'tourney:<day>'), collected by the
--     game with claim_coin_purchases() like a coin pack. ref is unique, so a day's prize can only ever go in once.
--     The two columns below are in coin_purchases.sql already; this only makes sure the live table has them
--     (without them the server writes the row without source/pack, and the game's toast says "Coins purchased").
--   • tourney_results: one line a day (who won, how many played), for the record. The live server writes it with the
--     service key; nobody else can read or write it. Until it exists the server skips it.

alter table public.coin_purchases add column if not exists source text not null default 'stripe';
alter table public.coin_purchases add column if not exists pack text;

create table if not exists public.tourney_results (
  day           date primary key,
  sport         text not null,
  start_at      timestamptz not null,
  entrants      int  not null default 0,
  rounds        int  not null default 0,
  champion_id   uuid,
  champion_name text,
  prize         int  not null default 0,
  status        text not null,
  created_at    timestamptz not null default now()
);
alter table public.tourney_results enable row level security;
-- (no policies: only the service key reads or writes it)
