-- Privacy and access tests for Owluna. Run with `supabase test db`.
-- Every test runs inside one transaction that is rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(70);

-- Fictional users, separate from seed.sql
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'luna@tests.local'),
  ('a0000000-0000-4000-8000-000000000002', 'owl@tests.local'),
  ('a0000000-0000-4000-8000-000000000003', 'stranger@tests.local'),
  ('a0000000-0000-4000-8000-000000000004', 'sol@tests.local');

insert into public.profiles (id, role, display_name, cycle_length) values
  ('a0000000-0000-4000-8000-000000000001', 'wellness', 'Luna', 30),
  ('a0000000-0000-4000-8000-000000000002', 'partner', 'Owl', 28),
  ('a0000000-0000-4000-8000-000000000003', 'partner', 'Stranger', 28),
  ('a0000000-0000-4000-8000-000000000004', 'wellness', 'Sol', 28);

insert into public.period_entries (user_id, start_date, end_date) values
  ('a0000000-0000-4000-8000-000000000001', '2025-11-08', '2025-11-12'),
  ('a0000000-0000-4000-8000-000000000001', '2025-12-08', '2025-12-12'),
  ('a0000000-0000-4000-8000-000000000001', '2026-01-02', null);

-- d1 pain + symptom, d2 pain only, d3 symptom only, d4 private note only
insert into public.daily_logs (user_id, log_date, pain, symptoms, note) values
  ('a0000000-0000-4000-8000-000000000001', '2026-01-02', 4, '{cramps}', 'private one'),
  ('a0000000-0000-4000-8000-000000000001', '2026-01-03', 6, '{}', null),
  ('a0000000-0000-4000-8000-000000000001', '2026-01-04', null, '{headache}', null),
  ('a0000000-0000-4000-8000-000000000001', '2026-01-05', null, '{}', 'private two');

-- An expired invite from Sol
insert into public.partner_connections (wellness_user_id, invite_code, invite_expires_at)
values ('a0000000-0000-4000-8000-000000000004', 'EXPIRED1', now() - interval '1 hour');

-- Switch to a signed-in user. Call `reset role` before switching to another user.
create function pg_temp.login(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', (select id from auth.users where email = who || '@tests.local'),
    'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- ── New profiles and roles ─────────────────────────────────────────────
select results_eq(
  $$ select share_cycle, share_pain, share_symptoms from sharing_permissions
     where user_id = 'a0000000-0000-4000-8000-000000000001' $$,
  $$ values (false, false, false) $$,
  'new_wellness_profile_gets_private_defaults');
select is((select count(*)::int from sharing_permissions where user_id = 'a0000000-0000-4000-8000-000000000002'),
  0, 'partner profile gets no sharing row');

select pg_temp.login('owl');
select throws_ok($$ select public.create_invite() $$, '42501', null, 'partner cannot create an invite');

reset role; select pg_temp.login('luna');
select throws_ok($$ select public.accept_invite('ABCDEFGH') $$, '42501', null, 'wellness user cannot accept an invite');
select lives_ok($$ select set_config('test.code', public.create_invite(), true) $$, 'wellness user creates an invite');

reset role; select pg_temp.login('owl');
select lives_ok($$ select public.accept_invite(current_setting('test.code')) $$, 'partner accepts the invite');
select throws_ok($$ select public.accept_invite(current_setting('test.code')) $$, 'P0001', null, 'an invite cannot be reused');

-- ── Partner cannot read raw tables ─────────────────────────────────────
select is_empty($$ select * from daily_logs $$, 'partner_cannot_select_raw_tables: daily_logs');
select is_empty($$ select * from period_entries $$, 'partner_cannot_select_raw_tables: period_entries');
select is_empty($$ select * from sharing_permissions $$, 'partner_cannot_select_raw_tables: sharing_permissions');
select is_empty($$ select * from profiles where id <> auth.uid() $$, 'partner cannot read her profile row');

-- ── Sharing off ────────────────────────────────────────────────────────
select is_empty($$ select * from shared_periods() $$, 'sharing_off_returns_nothing: periods');
select is_empty($$ select * from shared_daily_logs('2000-01-01', '2100-01-01') $$, 'sharing_off_returns_nothing: daily logs');
select is_empty($$ select * from shared_cycle_settings() $$, 'sharing_off_returns_nothing: cycle settings');
select is(public.partner_display_name(), 'Luna', 'connected partner sees her display name');

reset role; select pg_temp.login('luna');
select is((select count(*)::int from daily_logs), 4, 'luna_reads_own_logs');
select lives_ok($$ insert into daily_logs (log_date, pain) values ('2026-01-03', 7)
  on conflict (user_id, log_date) do update set log_date = excluded.log_date, pain = excluded.pain $$,
  'she saves a day with an upsert');
select is((select pain from daily_logs where log_date = '2026-01-03'), 7::smallint, 'the upsert updates her existing day');
update daily_logs set pain = 6 where log_date = '2026-01-03';
select is(public.partner_display_name(), 'Owl', 'she sees her partner''s display name');
update sharing_permissions set share_pain = true where user_id = auth.uid();

-- ── Pain shared ────────────────────────────────────────────────────────
reset role; select pg_temp.login('owl');
select results_eq(
  $$ select log_date, pain, symptoms from shared_daily_logs('2000-01-01', '2100-01-01') $$,
  $$ values ('2026-01-02'::date, 4::smallint, '{}'::text[]), ('2026-01-03'::date, 6::smallint, '{}'::text[]) $$,
  'sharing_on_returns_allowed_columns: pain only, symptoms hidden, note-only day hidden');
select is(pg_get_function_result('public.shared_daily_logs(date,date)'::regprocedure),
  'TABLE(log_date date, pain smallint, symptoms text[])', 'shared_daily_logs has no note column');
select is_empty($$ select * from shared_periods() $$, 'periods stay hidden while share_cycle is off');

reset role; select pg_temp.login('luna');
update sharing_permissions set share_pain = false, share_symptoms = true where user_id = auth.uid();

reset role; select pg_temp.login('owl');
select results_eq(
  $$ select log_date, pain, symptoms from shared_daily_logs('2000-01-01', '2100-01-01') $$,
  $$ values ('2026-01-02'::date, null::smallint, '{cramps}'::text[]), ('2026-01-04'::date, null::smallint, '{headache}'::text[]) $$,
  'symptoms only: pain hidden');

reset role; select pg_temp.login('luna');
update sharing_permissions set share_symptoms = false where user_id = auth.uid();

reset role; select pg_temp.login('owl');
select is_empty($$ select * from shared_daily_logs('2000-01-01', '2100-01-01') $$, 'revoked_sharing_hides_data');

reset role; select pg_temp.login('luna');
update sharing_permissions set share_cycle = true, share_pain = true, share_symptoms = true where user_id = auth.uid();

-- ── Everything shared ──────────────────────────────────────────────────
reset role; select pg_temp.login('owl');
select is((select count(*)::int from shared_daily_logs('2000-01-01', '2100-01-01')), 3, 'all sharing on: three days');
select is_empty($$ select * from shared_daily_logs('2000-01-01', '2100-01-01') where log_date = '2026-01-05' $$,
  'note_only_day_hidden');
select is((select count(*)::int from shared_periods()), 3, 'all periods shared');
select results_eq($$ select timezone, cycle_length, period_length from shared_cycle_settings() $$,
  $$ values ('Asia/Colombo'::text, 30, 5) $$, 'cycle settings shared');

-- ── Partner cannot change her data or anyone's role ────────────────────
update sharing_permissions set share_cycle = false where user_id = 'a0000000-0000-4000-8000-000000000001';
reset role;
select is((select share_cycle from sharing_permissions where user_id = 'a0000000-0000-4000-8000-000000000001'),
  true, 'partner_cannot_change_sharing');

select pg_temp.login('owl');
select throws_ok($$ update profiles set role = 'wellness' where id = auth.uid() $$, '42501', null, 'nobody_can_change_role: partner');
select throws_ok($$ insert into daily_logs (user_id, log_date) values ('a0000000-0000-4000-8000-000000000001', '2026-02-01') $$,
  '42501', null, 'partner cannot write logs for her');

reset role; select pg_temp.login('luna');
select throws_ok($$ update profiles set role = 'partner' where id = auth.uid() $$, '42501', null, 'nobody_can_change_role: wellness');

-- ── A stranger sees nothing ────────────────────────────────────────────
reset role; select pg_temp.login('stranger');
select is_empty($$
  select 1 from daily_logs union all select 1 from period_entries union all select 1 from sharing_permissions
  union all select 1 from love_notes union all select 1 from care_requests union all select 1 from partner_connections
  union all select 1 from profiles where id <> auth.uid() $$, 'stranger_sees_nothing: tables');
select is_empty($$
  select 1 from shared_periods() union all select 1 from shared_daily_logs('2000-01-01', '2100-01-01')
  union all select 1 from shared_cycle_settings() $$, 'stranger_sees_nothing: shared functions');
select is(public.partner_display_name(), null, 'stranger has no partner name');
select throws_ok($$ select public.accept_invite('EXPIRED1') $$, 'P0001', null, 'expired_invite_rejected');

-- ── Love notes ─────────────────────────────────────────────────────────
reset role; select pg_temp.login('owl');
select lives_ok($$ insert into love_notes (recipient_id, body) values ('a0000000-0000-4000-8000-000000000001', 'Now') $$,
  'partner sends a note now');
select lives_ok($$ insert into love_notes (recipient_id, body, deliver_at)
  values ('a0000000-0000-4000-8000-000000000001', 'Later', now() + interval '1 day') $$, 'partner schedules a note');
select throws_ok($$ insert into love_notes (recipient_id, body) values ('a0000000-0000-4000-8000-000000000003', 'Hi') $$,
  '42501', null, 'partner cannot send notes to someone else');
select is((select count(*)::int from love_notes), 2, 'author sees both notes');

reset role; select pg_temp.login('luna');
select is((select count(*)::int from love_notes), 1, 'scheduled_note_hidden_until_due');
update love_notes set body = 'x' where body = 'Now';
select public.mark_note_read((select id from love_notes where body = 'Now'));

reset role; select pg_temp.login('owl');
select public.mark_note_read((select id from love_notes where body = 'Later'));

reset role;
select is((select body from love_notes where body in ('Now', 'x')), 'Now', 'recipient_cannot_edit_note');
select isnt((select read_at from love_notes where body = 'Now'), null, 'recipient marks a note read');
select is((select read_at from love_notes where body = 'Later'), null, 'author cannot mark her note read');

-- ── Care requests ──────────────────────────────────────────────────────
select pg_temp.login('luna');
select lives_ok($$ insert into care_requests (partner_id, kind) values ('a0000000-0000-4000-8000-000000000002', 'hug') $$,
  'she sends a care request');
select throws_ok($$ insert into care_requests (partner_id, kind) values ('a0000000-0000-4000-8000-000000000003', 'hug') $$,
  '42501', null, 'care_request_to_stranger_rejected');

reset role; select pg_temp.login('owl');
select is((select count(*)::int from care_requests), 1, 'partner sees the care request');
update care_requests set status = 'acknowledged', acknowledged_at = now() where status = 'open';
select is((select status from care_requests), 'acknowledged', 'partner acknowledges the request');
select isnt((select acknowledged_at from care_requests), null, 'partner stamps acknowledged_at');
select throws_ok($$ update care_requests set response_notified_at = now() where status = 'acknowledged' $$, '42501', null,
  'partner cannot forge response_notified_at');
select throws_ok($$ update care_requests set kind = 'call' where status = 'acknowledged' $$, '42501', null,
  'partner cannot change what she asked for');

-- ── Disconnect ─────────────────────────────────────────────────────────
reset role; select pg_temp.login('luna');
select public.disconnect_partner();
select throws_ok($$ insert into care_requests (partner_id, kind) values ('a0000000-0000-4000-8000-000000000002', 'hug') $$,
  '42501', null, 'no care requests after disconnecting');

reset role; select pg_temp.login('owl');
select is_empty($$
  select 1 from shared_periods() union all select 1 from shared_daily_logs('2000-01-01', '2100-01-01')
  union all select 1 from shared_cycle_settings() $$, 'disconnected_partner_sees_nothing');
select is(public.partner_display_name(), null, 'disconnected partner loses her name');
select throws_ok($$ insert into love_notes (recipient_id, body) values ('a0000000-0000-4000-8000-000000000001', 'Hi') $$,
  '42501', null, 'disconnected partner cannot send notes');
select is_empty($$ select * from care_requests $$, 'disconnected partner loses her care requests');
update love_notes set body = 'edited' where body = 'Later';
update care_requests set status = 'resolved';

reset role; select pg_temp.login('luna');
select is((select count(*)::int from care_requests), 1, 'she keeps her own care requests');

reset role;
select is((select body from love_notes where author_id = 'a0000000-0000-4000-8000-000000000002' and deliver_at > now()),
  'Later', 'disconnected partner cannot edit a scheduled note');
select isnt((select cancelled_at from love_notes where body = 'Later'), null, 'scheduled notes are cancelled on disconnect');
select is((select cancelled_at from love_notes where body = 'Now'), null, 'delivered notes stay');
select is((select status from care_requests), 'acknowledged', 'disconnected partner cannot update care requests');

-- ── Reconnecting starts private ────────────────────────────────────────
select pg_temp.login('luna');
select lives_ok($$ select set_config('test.code2', public.create_invite(), true) $$, 'she creates a new invite');
select is(char_length(current_setting('test.code2')), 12, 'invite codes are 12 characters');

reset role; select pg_temp.login('owl');
select lives_ok($$ select public.accept_invite(lower(current_setting('test.code2'))) $$, 'partner reconnects');

reset role; select pg_temp.login('luna');
select results_eq($$ select share_cycle, share_pain, share_symptoms from sharing_permissions $$,
  $$ values (false, false, false) $$, 'reconnecting resets her sharing to off');
select lives_ok($$ update profiles set timezone = 'Europe/London' where id = auth.uid() $$, 'she changes her timezone');
select throws_ok($$ update profiles set timezone = 'Mars/Base' where id = auth.uid() $$, '23514', null,
  'unknown timezones are rejected');

-- ── Signed-out visitors ────────────────────────────────────────────────
reset role;
set local role anon;
select throws_ok($$ select * from public.shared_periods() $$, '42501', null, 'anon cannot call shared functions');
select throws_ok($$ select * from public.daily_logs $$, '42501', null, 'anon cannot read tables');
select throws_ok($$ select public.create_invite() $$, '42501', null, 'anon cannot create invites');

select * from finish();
rollback;
