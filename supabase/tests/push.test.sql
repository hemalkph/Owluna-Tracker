-- Push notification tests for Owluna. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

insert into auth.users (id, email) values
  ('b0000000-0000-4000-8000-000000000001', 'luna@push.local'),
  ('b0000000-0000-4000-8000-000000000002', 'owl@push.local');
insert into public.profiles (id, role) values
  ('b0000000-0000-4000-8000-000000000001', 'wellness'),
  ('b0000000-0000-4000-8000-000000000002', 'partner');

create function pg_temp.login(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', (select id from auth.users where email = who || '@push.local'),
    'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- ── The cron job ─────────────────────────────────────────────────────────
select results_eq(
  $$ select schedule, command like '%/functions/v1/notify%' from cron.job where jobname = 'owluna-notify' $$,
  $$ values ('* * * * *', true) $$,
  'notify runs every minute');

-- ── Her phone ────────────────────────────────────────────────────────────
select pg_temp.login('luna');
select lives_ok($$ insert into device_tokens (expo_push_token) values ('ExponentPushToken[AbC123_-xyz]') $$,
  'she can save an Expo push token');
select lives_ok($$ insert into device_tokens (expo_push_token) values ('ExponentPushToken[AbC123_-xyz]')
  on conflict do nothing $$, 'saving the same token again is a no-op');
select throws_ok($$ insert into device_tokens (expo_push_token) values ('https://evil.example/x') $$,
  '23514', null, 'a token that is not an Expo push token is rejected');
reset role;

-- ── His browser ──────────────────────────────────────────────────────────
select pg_temp.login('owl');
select lives_ok($$ insert into push_subscriptions (endpoint, p256dh, auth)
  values ('https://fcm.googleapis.com/fcm/send/abc', 'key', 'secret') $$, 'Chrome endpoint is accepted');
select lives_ok($$ insert into push_subscriptions (endpoint, p256dh, auth)
  values ('https://web.push.apple.com/QGuQ', 'key', 'secret') $$, 'Safari endpoint is accepted');
select throws_ok($$ insert into push_subscriptions (endpoint, p256dh, auth)
  values ('https://attacker.example/fcm.googleapis.com/', 'key', 'secret') $$,
  '23514', null, 'an endpoint outside the push services is rejected');
select throws_ok($$ insert into push_subscriptions (endpoint, p256dh, auth)
  values ('https://fcm.googleapis.com.attacker.example/', 'key', 'secret') $$,
  '23514', null, 'a look-alike push host is rejected');
reset role;

-- Nobody signed in can see or add push targets.
set local role anon;
select throws_ok($$ select * from public.push_subscriptions $$, '42501', null, 'anon cannot read push subscriptions');
reset role;

select * from finish();
rollback;
