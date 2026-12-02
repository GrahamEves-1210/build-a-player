-- Soccer seasons were refused since launch (owner 12-02): simulations' valid_wins rule allows a season of exactly
-- 17 or 82 decided games (football, the NBA). A soccer season's wins + losses (draws apart) is 8-17 in the
-- Champions League, 3-7 at a World Cup. The rule keeps football and basketball as they were and lets a soccer
-- season through with 0-38. Safe to run again.
alter table public.simulations drop constraint if exists valid_wins;
alter table public.simulations add constraint valid_wins check (
  (wins + losses) = any (array[17, 82])
  or (coalesce(game_mode, '') like 'soccer%' and wins >= 0 and losses >= 0 and wins + losses <= 38)
) not valid;
