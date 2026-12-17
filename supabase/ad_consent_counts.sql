-- Relevant-ads opt-in (AdConsentPrompt.jsx): who has answered, and how. The answer is kept on the account
-- (auth.users raw_user_meta_data: ad_email_share true / false, ad_email_share_at when). Read only.
select
  count(*) filter (where (raw_user_meta_data->>'ad_email_share') = 'true')  as allowed,
  count(*) filter (where (raw_user_meta_data->>'ad_email_share') = 'false') as said_no,
  count(*) filter (where raw_user_meta_data ? 'ad_email_share' is not true and email is not null) as not_asked_yet,
  min((raw_user_meta_data->>'ad_email_share_at')::timestamptz) as first_answer,
  max((raw_user_meta_data->>'ad_email_share_at')::timestamptz) as latest_answer
from auth.users;
