-- Support: a player bought the Franchise Sandbox meaning the Career Sandbox (same price, 8,000 coins).
-- Gives him the Career Sandbox. Owned items merge across devices and are never taken away
-- (lib/progress.js mergeRemote), so the Franchise one stays with him too.
-- Change the username on the line marked <<. Running it twice does nothing more.
do $$
declare
  uname text := 'george4563';   -- <<
  uid   uuid;
  n     int;
  prof  jsonb;
begin
  select count(*), min(id::text)::uuid into n, uid from public.accounts where lower(username) = lower(uname);
  if n <> 1 then raise exception 'found % accounts for %, nothing changed', n, uname; end if;
  select app_profile into prof from public.accounts where id = uid;
  if prof is null or not (coalesce(prof -> 'owned', '{}'::jsonb) ? 'sandbox-franchise') then
    raise exception '% does not own the Franchise Sandbox, nothing changed', uname;
  end if;
  if not (prof -> 'owned' ? 'sandbox-career') then
    update public.accounts
    set app_profile = jsonb_set(app_profile, '{owned,sandbox-career}', to_jsonb(floor(extract(epoch from now()) * 1000)))
    where id = uid;
  end if;
end $$;

-- check: both should say true
select username,
       app_profile -> 'owned' ? 'sandbox-franchise' as franchise_sandbox,
       app_profile -> 'owned' ? 'sandbox-career'    as career_sandbox
from public.accounts where lower(username) = lower('george4563');
