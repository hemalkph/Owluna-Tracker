-- Local development data only. Fictional people, never real health data.
-- Sign-in for all three accounts: email below, password 'owluna-local-dev-only'.
--   luna@owluna.test      wellness (the app)
--   owl@owluna.test       partner (the dashboard), connected to Luna, all sharing off
--   stranger@owluna.test  partner, not connected to anyone

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
       extensions.crypt('owluna-local-dev-only', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('10000000-0000-4000-8000-000000000001'::uuid, 'luna@owluna.test'),
  ('10000000-0000-4000-8000-000000000002'::uuid, 'owl@owluna.test'),
  ('10000000-0000-4000-8000-000000000003'::uuid, 'stranger@owluna.test')
) as u (id, email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, json_build_object('sub', id::text, 'email', email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users where email like '%@owluna.test';

insert into public.profiles (id, role, display_name, onboarded_at) values
  ('10000000-0000-4000-8000-000000000001', 'wellness', 'Luna', now()),
  ('10000000-0000-4000-8000-000000000002', 'partner', 'Owl', now()),
  ('10000000-0000-4000-8000-000000000003', 'partner', 'Stranger', now());

insert into public.partner_connections (wellness_user_id, partner_user_id, invite_code, invite_expires_at, status, accepted_at)
values ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
        'SEEDLUNA', now() + interval '24 hours', 'active', now());

-- Four periods ending with one in progress, relative to today so the data stays current.
insert into public.period_entries (user_id, start_date, end_date) values
  ('10000000-0000-4000-8000-000000000001', current_date - 86, current_date - 82),
  ('10000000-0000-4000-8000-000000000001', current_date - 58, current_date - 54),
  ('10000000-0000-4000-8000-000000000001', current_date - 29, current_date - 25),
  ('10000000-0000-4000-8000-000000000001', current_date - 1, null);

insert into public.daily_logs (user_id, log_date, pain, flow, symptoms, note) values
  ('10000000-0000-4000-8000-000000000001', current_date - 29, 6, 'heavy', '{cramps,back_pain}', null),
  ('10000000-0000-4000-8000-000000000001', current_date - 28, 4, 'medium', '{cramps}', null),
  ('10000000-0000-4000-8000-000000000001', current_date - 10, null, null, '{}', 'A private thought'),
  ('10000000-0000-4000-8000-000000000001', current_date - 1, 5, 'medium', '{cramps,fatigue}', null);

insert into public.love_notes (author_id, recipient_id, body, deliver_at, delivered_at) values
  ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001',
   'Thinking of you today.', now() - interval '1 day', now() - interval '1 day'),
  ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001',
   'A surprise for tomorrow.', now() + interval '1 day', null);
