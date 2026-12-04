-- Ratings requests for the ratings Sheet's "Requests" tab (owner, 2026-12-03). An Apps Script in the Sheet calls
-- public.sheet_ratings_feedback every hour with its own key (header x-sheet-token). The key can read Ratings
-- feedback only: date, the player's in-game name, the message, the sport, the page. No emails or user ids, and it
-- can't change anything. Run once in Supabase → SQL Editor. The key's hash goes in private.sheet_keys (the key itself
-- lives only in the Sheet's script).
create schema if not exists private;
create table if not exists private.sheet_keys (hash text primary key, created_at timestamptz not null default now());
revoke all on private.sheet_keys from anon, authenticated;

create or replace function private.sheet_key_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.sheet_keys
    where hash = encode(extensions.digest(coalesce(current_setting('request.headers', true)::json->>'x-sheet-token', ''), 'sha256'), 'hex'))
$$;
revoke all on function private.sheet_key_ok() from public, anon, authenticated;

create or replace function public.sheet_ratings_feedback(p_after bigint default 0)
returns table (id bigint, created_at timestamptz, username text, message text, app text, page text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.sheet_key_ok() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select f.id, f.created_at, f.username, f.message, f.app, f.page
    from public.feedback f
    where f.kind = 'ratings' and f.id > coalesce(p_after, 0)
    order by f.id
    limit 500;
end $$;
revoke all on function public.sheet_ratings_feedback(bigint) from public;
grant execute on function public.sheet_ratings_feedback(bigint) to anon;
