-- Owluna schema: profiles, pairing, sharing switches, health logs, notes and care requests.
--
-- Access model
--   * Her health tables are owner-only under RLS. The partner has no policy on them at all.
--   * The partner reads her data only through the shared_* functions, which check an active
--     connection and her sharing switches on every call and never return her private note.
--   * Grants are explicit (new tables get no Data API access by default) and column-scoped,
--     so nobody can change a role, an owner id or a timestamp they shouldn't.
--
-- Safe to run twice: every statement is idempotent.

-- ── Private helpers (not exposed through the Data API) ───────────────────
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_timezone(tz text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = tz)
$$;

create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ── Tables ───────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 50),
  role text not null check (role in ('wellness', 'partner')),
  timezone text not null default 'Asia/Colombo' check (private.is_timezone(timezone)),
  cycle_length int not null default 28 check (cycle_length between 15 and 90),
  period_length int not null default 5 check (period_length between 1 and 15),
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.partner_connections (
  id uuid primary key default gen_random_uuid(),
  wellness_user_id uuid not null references public.profiles (id) on delete cascade,
  partner_user_id uuid references public.profiles (id) on delete cascade,
  invite_code text not null unique,
  invite_expires_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (status <> 'active' or partner_user_id is not null)
);
create unique index if not exists partner_connections_one_active_wellness
  on public.partner_connections (wellness_user_id) where status = 'active';
create unique index if not exists partner_connections_one_active_partner
  on public.partner_connections (partner_user_id) where status = 'active';

create table if not exists public.sharing_permissions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  share_cycle boolean not null default false,
  share_pain boolean not null default false,
  share_symptoms boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.period_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  start_date date not null,
  end_date date,
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  unique (user_id, start_date)
);

create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  log_date date not null,
  pain smallint check (pain between 0 and 10),
  flow text check (flow in ('none', 'spotting', 'light', 'medium', 'heavy')),
  symptoms text[] not null default '{}'
    check (symptoms <@ array['cramps', 'back_pain', 'headache', 'nausea', 'bloating', 'fatigue']),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create table if not exists public.love_notes (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  deliver_at timestamptz not null default now(),
  delivered_at timestamptz,
  read_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists love_notes_recipient_idx on public.love_notes (recipient_id, deliver_at);
create index if not exists love_notes_author_idx on public.love_notes (author_id);
create index if not exists love_notes_undelivered_idx on public.love_notes (deliver_at)
  where delivered_at is null and cancelled_at is null;

create table if not exists public.care_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  partner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in
    ('hug', 'call', 'talk', 'chocolate', 'unwell', 'space', 'miss_you', 'time_together', 'custom')),
  message text check (char_length(message) between 1 and 140),
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (kind <> 'custom' or message is not null)
);
create index if not exists care_requests_partner_idx on public.care_requests (partner_id, status);
create index if not exists care_requests_requester_idx on public.care_requests (requester_id);
create index if not exists care_requests_unnotified_idx on public.care_requests (created_at)
  where notified_at is null;

create table if not exists public.device_tokens (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  expo_push_token text not null check (char_length(expo_push_token) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, expo_push_token)
);

create table if not exists public.push_subscriptions (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);

-- ── Triggers ─────────────────────────────────────────────────────────────
-- Her sharing switches exist from the moment her profile does, all off.
create or replace function private.create_sharing_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.sharing_permissions (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists profiles_sharing_defaults on public.profiles;
create trigger profiles_sharing_defaults after insert on public.profiles
  for each row when (new.role = 'wellness') execute function private.create_sharing_defaults();

drop trigger if exists sharing_permissions_touch on public.sharing_permissions;
create trigger sharing_permissions_touch before update on public.sharing_permissions
  for each row execute function private.touch_updated_at();

drop trigger if exists daily_logs_touch on public.daily_logs;
create trigger daily_logs_touch before update on public.daily_logs
  for each row execute function private.touch_updated_at();

-- ── Pairing helper used by policies ──────────────────────────────────────
-- Security definer so policies can check the pairing without the caller reading the table.
create or replace function private.is_active_pair(wellness uuid, partner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.partner_connections
    where wellness_user_id = wellness and partner_user_id = partner and status = 'active'
  )
$$;
revoke all on function private.is_active_pair(uuid, uuid), private.is_timezone(text),
  private.touch_updated_at(), private.create_sharing_defaults() from public;
grant execute on function private.is_active_pair(uuid, uuid), private.is_timezone(text) to authenticated;

-- ── Row level security ───────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.partner_connections enable row level security;
alter table public.sharing_permissions enable row level security;
alter table public.period_entries enable row level security;
alter table public.daily_logs enable row level security;
alter table public.love_notes enable row level security;
alter table public.care_requests enable row level security;
alter table public.device_tokens enable row level security;
alter table public.push_subscriptions enable row level security;

-- profiles: own row only. Rows are created by seed.sql or provision.sql, never by users.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- partner_connections: both people can see their own connection. Changes go through functions.
drop policy if exists partner_connections_select_own on public.partner_connections;
create policy partner_connections_select_own on public.partner_connections for select to authenticated
  using (wellness_user_id = (select auth.uid()) or partner_user_id = (select auth.uid()));

-- sharing_permissions: only she can see and change her switches.
drop policy if exists sharing_select_own on public.sharing_permissions;
create policy sharing_select_own on public.sharing_permissions for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists sharing_update_own on public.sharing_permissions;
create policy sharing_update_own on public.sharing_permissions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- period_entries and daily_logs: owner only, for everything.
drop policy if exists period_entries_own on public.period_entries;
create policy period_entries_own on public.period_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists daily_logs_own on public.daily_logs;
create policy daily_logs_own on public.daily_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- love_notes: he writes to her while connected; she sees a note only once it is due.
drop policy if exists love_notes_select on public.love_notes;
create policy love_notes_select on public.love_notes for select to authenticated
  using (
    author_id = (select auth.uid())
    or (recipient_id = (select auth.uid()) and deliver_at <= now() and cancelled_at is null)
  );
drop policy if exists love_notes_insert_partner on public.love_notes;
create policy love_notes_insert_partner on public.love_notes for insert to authenticated
  with check (author_id = (select auth.uid()) and private.is_active_pair(recipient_id, (select auth.uid())));
-- Only notes that are not yet due can be edited or cancelled, and only while still connected.
drop policy if exists love_notes_update_author on public.love_notes;
create policy love_notes_update_author on public.love_notes for update to authenticated
  using (author_id = (select auth.uid()) and deliver_at > now() and cancelled_at is null
         and private.is_active_pair(recipient_id, (select auth.uid())))
  with check (author_id = (select auth.uid()));

-- care_requests: she sends to her connected partner and always sees her own.
-- He sees and updates them only while connected.
drop policy if exists care_requests_insert_requester on public.care_requests;
create policy care_requests_insert_requester on public.care_requests for insert to authenticated
  with check (requester_id = (select auth.uid()) and private.is_active_pair((select auth.uid()), partner_id));
drop policy if exists care_requests_select_party on public.care_requests;
create policy care_requests_select_party on public.care_requests for select to authenticated
  using (
    requester_id = (select auth.uid())
    or (partner_id = (select auth.uid()) and private.is_active_pair(requester_id, (select auth.uid())))
  );
drop policy if exists care_requests_update_partner on public.care_requests;
create policy care_requests_update_partner on public.care_requests for update to authenticated
  using (partner_id = (select auth.uid()) and private.is_active_pair(requester_id, (select auth.uid())))
  with check (partner_id = (select auth.uid()));

-- device_tokens and push_subscriptions: owner only.
drop policy if exists device_tokens_own on public.device_tokens;
create policy device_tokens_own on public.device_tokens for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── Grants ───────────────────────────────────────────────────────────────
-- Start from nothing, then grant exactly what each table needs. anon gets nothing.
revoke all on public.profiles, public.partner_connections, public.sharing_permissions,
  public.period_entries, public.daily_logs, public.love_notes, public.care_requests,
  public.device_tokens, public.push_subscriptions from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, timezone, cycle_length, period_length, onboarded_at) on public.profiles to authenticated;

grant select on public.partner_connections to authenticated;

grant select on public.sharing_permissions to authenticated;
grant update (share_cycle, share_pain, share_symptoms) on public.sharing_permissions to authenticated;

grant select, delete on public.period_entries to authenticated;
grant insert (start_date, end_date), update (start_date, end_date) on public.period_entries to authenticated;

grant select, delete on public.daily_logs to authenticated;
grant insert (log_date, pain, flow, symptoms, note), update (pain, flow, symptoms, note)
  on public.daily_logs to authenticated;

grant select on public.love_notes to authenticated;
grant insert (recipient_id, body, deliver_at), update (body, deliver_at, cancelled_at)
  on public.love_notes to authenticated;

grant select on public.care_requests to authenticated;
grant insert (partner_id, kind, message), update (status, resolved_at) on public.care_requests to authenticated;

grant select, delete on public.device_tokens to authenticated;
grant insert (expo_push_token) on public.device_tokens to authenticated;

grant select, delete on public.push_subscriptions to authenticated;
grant insert (endpoint, p256dh, auth) on public.push_subscriptions to authenticated;

-- The notify Edge Function (Task 10) runs as service_role.
grant select, insert, update, delete on public.profiles, public.partner_connections,
  public.sharing_permissions, public.period_entries, public.daily_logs, public.love_notes,
  public.care_requests, public.device_tokens, public.push_subscriptions to service_role;

-- ── Functions callable by signed-in users ────────────────────────────────
-- All are security definer with an empty search_path and check auth.uid() themselves.

create or replace function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  code text;
begin
  if not exists (select 1 from public.profiles where id = uid and role = 'wellness') then
    raise exception 'Only the wellness account can create an invite' using errcode = '42501';
  end if;
  if exists (select 1 from public.partner_connections where wellness_user_id = uid and status = 'active') then
    raise exception 'Already connected to a partner';
  end if;
  delete from public.partner_connections where wellness_user_id = uid and status = 'pending';
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.partner_connections (wellness_user_id, invite_code, invite_expires_at)
  values (uid, code, now() + interval '24 hours');
  return code;
end $$;

create or replace function public.accept_invite(code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  wellness uuid;
begin
  if not exists (select 1 from public.profiles where id = uid and role = 'partner') then
    raise exception 'Only the partner account can accept an invite' using errcode = '42501';
  end if;
  if exists (select 1 from public.partner_connections where partner_user_id = uid and status = 'active') then
    raise exception 'Already connected';
  end if;
  update public.partner_connections
  set partner_user_id = uid, status = 'active', accepted_at = now()
  where invite_code = upper(btrim(code)) and status = 'pending' and invite_expires_at > now()
  returning wellness_user_id into wellness;
  if wellness is null then
    raise exception 'Invite code is invalid or expired';
  end if;
  -- Every new connection starts private, even with someone she was connected to before.
  update public.sharing_permissions
  set share_cycle = false, share_pain = false, share_symptoms = false
  where user_id = wellness;
end $$;

create or replace function public.disconnect_partner() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  -- Revoke, and cancel his notes to her that are not yet due so nothing arrives afterwards.
  with revoked as (
    update public.partner_connections
    set status = 'revoked'
    where status in ('pending', 'active') and (wellness_user_id = uid or partner_user_id = uid)
    returning wellness_user_id, partner_user_id
  )
  update public.love_notes n
  set cancelled_at = now()
  from revoked r
  where n.author_id = r.partner_user_id and n.recipient_id = r.wellness_user_id
    and n.deliver_at > now() and n.cancelled_at is null;
end $$;

-- The other person's display name while connected, from either side.
create or replace function public.partner_display_name() returns text
language sql stable security definer set search_path = '' as $$
  select p.display_name
  from public.partner_connections c
  join public.profiles p
    on p.id = case when c.wellness_user_id = auth.uid() then c.partner_user_id else c.wellness_user_id end
  where c.status = 'active' and (c.wellness_user_id = auth.uid() or c.partner_user_id = auth.uid())
$$;

create or replace function public.shared_periods() returns table (start_date date, end_date date)
language sql stable security definer set search_path = '' as $$
  select e.start_date, e.end_date
  from public.partner_connections c
  join public.sharing_permissions s on s.user_id = c.wellness_user_id and s.share_cycle
  join public.period_entries e on e.user_id = c.wellness_user_id
  where c.partner_user_id = auth.uid() and c.status = 'active'
  order by e.start_date
$$;

-- Needed by the dashboard to predict and to count days in her timezone.
create or replace function public.shared_cycle_settings()
returns table (timezone text, cycle_length int, period_length int)
language sql stable security definer set search_path = '' as $$
  select p.timezone, p.cycle_length, p.period_length
  from public.partner_connections c
  join public.sharing_permissions s on s.user_id = c.wellness_user_id and s.share_cycle
  join public.profiles p on p.id = c.wellness_user_id
  where c.partner_user_id = auth.uid() and c.status = 'active'
$$;

-- Only days with something she chose to share. Her note is never returned, and with both
-- switches off no rows come back, so the dates she logged stay private too.
create or replace function public.shared_daily_logs(from_date date, to_date date)
returns table (log_date date, pain smallint, symptoms text[])
language sql stable security definer set search_path = '' as $$
  select d.log_date,
         case when s.share_pain then d.pain end,
         case when s.share_symptoms then d.symptoms else '{}'::text[] end
  from public.partner_connections c
  join public.sharing_permissions s on s.user_id = c.wellness_user_id
  join public.daily_logs d on d.user_id = c.wellness_user_id
  where c.partner_user_id = auth.uid() and c.status = 'active'
    and d.log_date between from_date and to_date
    and ((s.share_pain and d.pain is not null) or (s.share_symptoms and cardinality(d.symptoms) > 0))
  order by d.log_date
$$;

create or replace function public.mark_note_read(note_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.love_notes
  set read_at = now()
  where id = note_id and recipient_id = auth.uid() and read_at is null
    and deliver_at <= now() and cancelled_at is null
$$;

-- New functions are executable by everyone by default. Only signed-in users may call these.
revoke all on function public.create_invite(), public.accept_invite(text), public.disconnect_partner(),
  public.partner_display_name(), public.shared_periods(), public.shared_cycle_settings(),
  public.shared_daily_logs(date, date), public.mark_note_read(uuid)
  from public, anon;
grant execute on function public.create_invite(), public.accept_invite(text), public.disconnect_partner(),
  public.partner_display_name(), public.shared_periods(), public.shared_cycle_settings(),
  public.shared_daily_logs(date, date), public.mark_note_read(uuid)
  to authenticated;
