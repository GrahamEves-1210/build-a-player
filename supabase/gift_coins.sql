-- Gift coins to one player by username (support). Lands in coin_purchases as source 'gift';
-- the game collects it the next time he opens it while signed in (claim_coin_purchases).
-- Change the username and amount on the two lines marked <<. The ref makes a second run do nothing.
-- Matches the username with I or l at the start, since they look the same in email.
do $$
declare
  uname text := 'Ijoinedthisgame';   -- <<
  amt   int  := 2000;                -- <<
  uid   uuid;
  n     int;
begin
  select count(*), min(id::text)::uuid into n, uid
  from public.accounts
  where lower(username) in (lower(uname), lower('l' || substr(uname, 2)), lower('I' || substr(uname, 2)));
  if n <> 1 then raise exception 'found % accounts for %, nothing given', n, uname; end if;
  insert into public.coin_purchases (user_id, coins, source, ref)
  values (uid, amt, 'gift', 'gift-' || lower(uname) || '-' || current_date)
  on conflict (ref) do nothing;
end $$;

-- check it landed (claimed_at fills in once he opens the game)
select a.username, p.coins, p.source, p.created_at, p.claimed_at
from public.coin_purchases p join public.accounts a on a.id = p.user_id
where p.source = 'gift' order by p.created_at desc limit 5;
