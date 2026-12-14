-- Find an account by username (support, read-only). Change the name on the last line.
-- login_email ending @buildaplayer.app = a username-only account: no real email to reset with.
-- recovery_email = the email he added in Profile (password resets go there), if any.
select a.username,
       u.email as login_email,
       u.raw_user_meta_data->>'contact_email' as recovery_email,
       u.raw_app_meta_data->>'provider' as provider,
       u.created_at, u.last_sign_in_at
from public.accounts a
join auth.users u on u.id = a.id
where lower(a.username) = lower('AAAAAAAA');
