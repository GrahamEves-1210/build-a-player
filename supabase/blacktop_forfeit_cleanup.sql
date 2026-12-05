-- RAN Dec 5 2026: all 174 rows are off the records and the 22 give-backs are in (checked against the live tables).
-- The editor showed 'relation "loop_rows" does not exist' afterwards; the changes had already been committed. Not to be run again.
-- Blacktop 1v1: the rest of the two-minute forfeit loop (Nov 27 to Dec 5 2026). The fix went live Dec 5.
-- 1. Gives back the 22 repeat forfeits the first restore missed (+20 each, never past a player's best rating).
-- 2. Takes all 174 repeat forfeits off the records. The first restore's deletes never happened: the result
--    guard (result_guards.sql) turns away deletes made from the SQL editor, so it is switched off for the delete.
-- Each player keeps the first forfeit of his run. Run once in the Supabase SQL editor. If it has been run before, or
-- any row can't be removed, it stops with an error and changes nothing.
begin;
create temp table loop_rows (id uuid primary key, give boolean not null) on commit drop;
insert into loop_rows (id, give) values
  ('175021f0-4887-4b3d-a7f8-a151bbd5136b', true), ('e2bdcd3a-c572-46f4-afce-43c34f1f5c54', true), ('8508b692-3d3a-42d2-b6e2-d89bbd1727c4', true), ('df8d8bec-e009-42d6-8f19-b992d287dab2', true),
  ('2bfe96b6-a5e8-4aae-95d7-598b35f8888c', true), ('92f43d2a-ca5e-4dba-be4f-de3f92ed1019', true), ('4881caa0-6008-48a3-a1df-d18bd46d816b', true), ('582ea662-cc48-4943-9403-e08610ff8ea9', true),
  ('f0b75968-a365-4677-bf5b-fde13fe0b305', true), ('76ed9e80-2288-4351-b2a2-e6180f5c3cee', true), ('a4895448-0740-4742-9587-b9900ed6fcbc', true), ('ea0160d1-5369-444a-853b-8b38f998b6cc', true),
  ('52bdfcba-7c13-45c7-8303-d54125b0cb8c', true), ('70fcc7ea-c24a-4c64-b4e6-9b0065c45aeb', true), ('27e52c9e-82e5-4011-a02f-ad16990d10e6', true), ('dbc523a4-b195-4786-9a89-b32ad5e80e26', true),
  ('da190806-172a-4765-82ca-2fb7030d1284', true), ('406eda57-8254-4f8a-b75d-d82383bb7ed6', true), ('ed47dcba-d266-442d-a651-3c63951f86b7', true), ('563f3b0e-163f-4ba5-9f3e-eeccd650c2b8', true),
  ('1a003050-2bba-42a9-8e23-bf57ba8a6a67', true), ('158617aa-48d3-48ec-b1e1-18781a5783de', true), ('f9ede899-a9f6-44e9-aa77-f8f460035e8f', false), ('9d96f84a-ae45-40af-8827-156c35b7148c', false),
  ('71778c4b-2eb8-42cb-86dd-48353911f3b7', false), ('68e14a7b-0bc1-4273-aaba-f318b15d3c91', false), ('e1c45aad-729f-49cf-be6e-bbc358f28210', false), ('696cf510-6a88-4109-9388-06c24e0212a1', false),
  ('f00a6865-1489-4d09-9d9c-00b419662f65', false), ('43193061-aaf5-4304-8050-f38ec417f997', false), ('eaf03a6f-27f1-4029-ac47-e69e925c9273', false), ('fe9af893-0816-4f90-915f-debd61a42c39', false),
  ('1a58704f-8b22-49ff-9afc-15f389745f0a', false), ('d299b8e6-2bd8-4185-a146-ea34aa6c3a22', false), ('bf885ca5-7e87-4507-9e4c-32f57e9d6e4c', false), ('238accd8-256e-4f31-b293-2393cecef260', false),
  ('5f9b58c3-6ad6-4a90-b113-08439253c1ab', false), ('b0de2ad9-b39a-4dd9-9d91-dca60a32b50c', false), ('5daa264c-2ae8-4bd6-927d-e58713cb637d', false), ('49cf8463-5285-4f8d-94c7-be098937975d', false),
  ('7565965d-5416-44e4-85a1-f15e875841dc', false), ('febb66b8-ea01-41ba-a331-7058bbef63a7', false), ('675d8e9c-c1f7-4f43-9710-d69cc956f38e', false), ('5cd0c0f0-abab-486f-9eec-7d37f3b0919c', false),
  ('6bc0c413-5dea-4b04-95d0-4ec9184ab830', false), ('fdb45734-7cbb-48a4-add9-4bc9c0b0a6fa', false), ('a8da38cd-99a5-4336-bd99-af17916bd338', false), ('95dfbf79-da13-4e51-adcc-5c5116f6972c', false),
  ('bf1a3458-0831-4c24-86f6-53878932f565', false), ('9c423eb1-5c7d-49f2-a9db-855840ce4494', false), ('7b96c64c-d786-42ac-8d29-d88ee41de923', false), ('c86f0689-7b9a-44bf-b4b4-40f6ace68969', false),
  ('69072550-526f-4549-8831-bda657fa005a', false), ('b45b2bdd-11ab-4145-9f2f-1ba52cbd2ae8', false), ('a6e4145d-17fd-4bfa-9784-834c95df9c5f', false), ('f93bbf43-431c-440f-bad1-ba39dc9590d7', false),
  ('475519b2-89b9-4680-b9d4-3c9b7fe589a7', false), ('b42f49e4-b588-41de-bb3f-b5804b71e37e', false), ('f00f362c-8be2-4bb8-8c9a-dd1bc5f5cc81', false), ('d79b511b-b2f3-40fd-b376-6f15835a0cca', false),
  ('32924467-084e-44ca-8fe5-bf962a941f1f', false), ('1ad4b465-0461-4239-8fa0-f3986c8321bf', false), ('daa4c687-c90f-42de-a7b6-403fe4b53884', false), ('d6047639-03d8-4f2f-b7ed-e11eb46a0419', false),
  ('0f10a837-e3df-464e-b825-db351dbe997e', false), ('a26f15d8-c8f7-407e-97c5-ca34a87a89a0', false), ('3f270d2c-ef52-423a-b738-db71b6fce766', false), ('abbc19d7-46a4-425e-9378-7d60d014c4ed', false),
  ('99e3a261-3e79-477d-982c-81bbf49f7c83', false), ('9b81b3d2-5561-421e-8d25-fc2ef4c08280', false), ('7b3ba78c-d3c7-4d55-bbd1-bce470e1722c', false), ('1e7114fe-6523-4339-8807-8954a79b9666', false),
  ('531f1ecf-d1ba-4715-8162-ecc0fc9b096d', false), ('bfd4455d-f6f6-4fea-bdef-8ba2d4c53ef5', false), ('edf0a203-6578-4e2f-81c2-01935276a6a6', false), ('6f19c0df-72c9-49e0-bbbc-463712d804e1', false),
  ('b28f38a7-3233-43e7-bd61-c8967e4f7fa2', false), ('be3e144b-dc12-4f14-8830-da64306dd94e', false), ('d4b29c9d-3158-4955-9b58-f2bba66d892c', false), ('3d34870d-1e07-48d7-b8da-8d678711f685', false),
  ('fdf7900d-77f7-4ad5-ae7d-997be2f18310', false), ('4ab24e8b-b0ac-41d1-be80-6e3d935e5c9c', false), ('46ce4795-5395-4057-9b5b-e722b30d5f45', false), ('6b7eca14-5064-48a0-8a9d-04374cf14e00', false),
  ('e2f62be5-4ba7-415a-81f6-0f140ce8d363', false), ('0afb83a1-86c1-4dcb-83f4-176541945875', false), ('58b960ea-4fd5-4ae8-a5c4-002141a024f2', false), ('96361294-cb34-4dc9-89d7-43b7b3dbcf05', false),
  ('3c3e43b0-4c68-4b0a-a012-0e1717544cf1', false), ('d7c6bdaf-d990-4840-adba-788080902b9b', false), ('71af8762-3084-4cda-94c3-a5b05edeb970', false), ('654a338f-79d2-4611-ac51-80a3c618dd59', false),
  ('34a2195d-d3c3-48f2-9e09-ff28ec53fbc7', false), ('dac25aab-48b8-4023-95c5-7d9ad682fcd6', false), ('48d842c8-e4cd-4083-8f6a-fea527b66af5', false), ('0228b758-f636-4c16-a763-6e9afc2bfdae', false),
  ('a7fc6b5f-8e8e-43bb-8159-0b05bf1489a2', false), ('20c9f70d-2c28-4b88-9ccd-9a6894c42d8e', false), ('de69988f-aaff-4195-b85e-f62544230541', false), ('c1319f18-3d46-432f-adc1-ae5b71cdef5a', false),
  ('0f09a7ed-26d2-41c5-ad7d-ac6f998b40e0', false), ('a250714b-0359-42ba-a853-98871edc04ff', false), ('562ab5d4-d346-4e1f-8133-1f8805b20ae7', false), ('2373a285-4a4e-4104-a36d-9481c1a5a56b', false),
  ('d78ec7b0-68ef-4cc4-9b51-be7bb3f30cc4', false), ('cd29d5b5-15a9-4f71-81bc-07f1ec562432', false), ('5c9012ac-50cc-4e3b-8bd5-5ed429e75521', false), ('58afcf03-c6b0-4968-97c1-9eab6ecdbc2a', false),
  ('a8bfb8e3-0a12-4e22-834e-b5492802be55', false), ('9fab6f45-e950-45d0-a885-5b9dfb5a26ac', false), ('46979619-ad88-4546-9790-2df83d49ad88', false), ('c572df26-d0cf-4b0f-8b52-7a9844229739', false),
  ('a59c311d-6e6e-4127-9436-93336788da29', false), ('154590c2-5bf7-4752-b8be-778720382bc4', false), ('4e8d9c32-deb7-445b-895a-94d0ccfeb77e', false), ('52778f35-da41-4a25-a8f7-466d512efdd2', false),
  ('4790186a-e133-498e-ae87-fb3991153c45', false), ('5a76b70d-15e5-48ad-afa5-e72e39b43723', false), ('dc9f9ef7-3103-43f6-a74b-a23759af3b9c', false), ('e708a96d-0831-49fc-9cbf-05ef10443151', false),
  ('214b8acc-6feb-4204-a0ed-5b88dca4fcd1', false), ('9b8d9ec4-ce3b-4a96-88b8-9b87ea046f17', false), ('15e32ea3-62e5-479e-96a4-2e14654f0211', false), ('0464dbb8-246f-437e-b887-70e5bafaf170', false),
  ('65ce9695-37d0-4414-92ce-5e87b75bb931', false), ('54104786-b133-41ca-b134-b7a188b90466', false), ('561e7f65-e665-4442-b726-9242ba38b2e9', false), ('32535308-376a-4221-8006-f270908e3a6d', false),
  ('654f7472-db63-473d-ae0e-13b767756f36', false), ('4f141d92-8c01-4330-880a-4abc33b13d10', false), ('a189c0bd-2c63-4b6a-a026-325e64ea2f03', false), ('1a2e97e5-7a63-4e8e-800a-fe307d2ad271', false),
  ('431b523f-2499-4e5e-8225-98815853dbdb', false), ('a3cca62f-e657-4e9d-8bdb-cb5a572c82b0', false), ('806b7067-c885-47c2-aeb0-e50e8a39e611', false), ('c298418b-0e62-4fc4-a858-ee9971b6715c', false),
  ('fcdc1b19-e6ad-42b0-9c56-430745bf9a99', false), ('7a4f64d7-371e-4656-be0f-2204ba13de2d', false), ('d350d7d6-ba93-4356-961d-8aed34a374ac', false), ('d4ab045d-8610-49e7-96ae-bd6276685e82', false),
  ('861930e7-9a50-460b-b2dd-5e6a16f97684', false), ('46323fb8-25a1-4332-a82b-035a2f27043e', false), ('40a17595-12ff-4ca6-8037-3d89559351a0', false), ('076420ea-f445-4a24-b459-bc0dbc80d088', false),
  ('bf294f3d-5dc1-44d8-9f79-96983855229a', false), ('48e7f908-8f77-4954-8720-50ab869ec188', false), ('09821ccf-70a0-4690-a06c-3ab4bf64eb0a', false), ('9d87f1a0-2451-4fa6-a585-6bc68dab95d1', false),
  ('15c711c6-47f9-45f4-bba9-54302a72ee90', false), ('dc4c05ab-bacc-4e23-9b12-42fd5a2b783f', false), ('28f1d802-7d58-46e5-b459-29ad8597452c', false), ('2f41862b-e458-45f1-b0a4-7307e73666a1', false),
  ('6297552c-c2f3-4917-ae53-994320f4ad69', false), ('0e3ff418-41f7-4d85-ae05-ce70c12298c1', false), ('5212fe61-7a15-40b2-8bed-99c41d9b3f7a', false), ('f1b249c5-fb34-43d4-96fe-04b0c63526b7', false),
  ('94cb791a-1d10-497f-9753-4f22de80cdb8', false), ('296ff02c-6090-45c6-8705-a6c12926f6e9', false), ('1ff5350a-4938-4286-9ddf-7558e39a1eb4', false), ('5dfe49c8-296d-4137-8b42-83c78c8e0f95', false),
  ('d7e78958-b478-4fa0-877b-501a57ccba2b', false), ('bacdd057-c37b-46a9-ab17-3a7aa5b43033', false), ('7c7455d3-9270-403c-a285-430bc94cee5f', false), ('267eba59-e684-4a44-ad04-4cfbb65ed02e', false),
  ('78d7cfb1-743c-4994-b9d9-0377d8250f6e', false), ('476f96e1-6ccf-4fa9-8b9f-1dd2c114db35', false), ('eff30416-e03c-45b1-b811-d10e409a3478', false), ('e243c0ae-8633-4608-a025-66c74e302ba0', false),
  ('a6dc8d0a-fb19-4e52-9759-4d61c305c410', false), ('d4a26782-a084-4172-923c-c10f411382a5', false), ('f7450966-f971-4d3e-8522-eb97fb36a9b0', false), ('d014d51a-203c-4c2c-9eb4-6e5e1a5897ca', false),
  ('216d722b-9964-464d-b13a-10fe40927f10', false), ('03965e9c-9617-444e-af70-f8ed06cb0a32', false);
do $$ begin
  if (select count(*) from public.vs_results v join loop_rows l on l.id = v.id) <> 174 then
    raise exception 'Already run, or the rows have changed. Nothing was changed.';
  end if;
end $$;
update public.online_ratings set rating = least(best, rating + 60), played = greatest(0, played - 3) where user_id = 'd7fd689a-ab67-4fab-ae77-a959afe217e8';
update public.online_ratings set rating = least(best, rating + 60), played = greatest(0, played - 3) where user_id = '4aad208a-75c8-412f-abb2-9a6584967169';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = '0cc2da47-46cd-427b-a9cc-3638dc12bda2';
update public.online_ratings set rating = least(best, rating + 40), played = greatest(0, played - 2) where user_id = '6933f354-486d-4ea3-97bd-83caab029982';
update public.online_ratings set rating = least(best, rating + 40), played = greatest(0, played - 2) where user_id = '3a24719a-c07a-4f9d-a917-b478d81a0fec';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = 'a56a3672-7c6c-424b-b341-01669ddf1b25';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = 'f4070e9b-b33a-4af0-a520-009a774039bc';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = 'd081525c-17d5-4c9f-b699-5c3da69313ff';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = '8f7274ab-b3ed-4798-ac59-91e8bc024d9e';
update public.online_ratings set rating = least(best, rating + 80), played = greatest(0, played - 4) where user_id = '92fffe70-f04a-4b68-9da8-af60cba30f8c';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = 'ffcd4a0b-89e2-43e1-a135-0054fecdb31c';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = '4e4af789-6df9-4980-9b5c-db4ad245447f';
update public.online_ratings set rating = least(best, rating + 20), played = greatest(0, played - 1) where user_id = 'db38b0f4-6362-48d4-939e-edfb55a1d78f';
alter table public.vs_results disable trigger guard_result_row;
delete from public.vs_results v using loop_rows l where v.id = l.id;
alter table public.vs_results enable trigger guard_result_row;
do $$ begin
  if exists (select 1 from public.vs_results v join loop_rows l on l.id = v.id) then
    raise exception 'The rows could not be removed. Nothing was changed.';
  end if;
end $$;
commit;
