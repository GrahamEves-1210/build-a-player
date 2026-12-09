-- Find a player's account from the email he gives support (read-only).
-- Replace the address on the last line. Matches part of the address, so a typo'd or
-- second account shows up too. "provider" says how he signed up (email, discord, apple).
select u.email, a.username, u.raw_app_meta_data->>'provider' as provider,
       u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as confirmed
from auth.users u
left join public.accounts a on a.id = u.id
where u.email ilike '%' || split_part('player@example.com', '@', 1) || '%'
order by u.created_at;
