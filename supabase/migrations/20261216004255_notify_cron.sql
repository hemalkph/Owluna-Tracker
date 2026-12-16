-- Push notifications (Task 10). Safe to run more than once.

-- ── Stricter push targets ────────────────────────────────────────────────
-- The notify function sends to whatever these tables hold, so only accept real
-- Expo tokens and the browser push services, never an arbitrary URL.
alter table public.device_tokens drop constraint if exists device_tokens_expo_format;
alter table public.device_tokens add constraint device_tokens_expo_format
  check (expo_push_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,180}\]$');

alter table public.push_subscriptions drop constraint if exists push_subscriptions_known_service;
alter table public.push_subscriptions add constraint push_subscriptions_known_service
  check (endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/');

-- ── Every minute, call the notify Edge Function ──────────────────────────
-- The URL and secret live in Vault, set by hand per environment:
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<same value as the NOTIFY_SECRET function secret>', 'notify_secret');
-- Until both exist the job does nothing.
-- shortcut: care-request push can lag up to 60 s; switch to a database webhook on insert if that feels slow.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- cron.schedule replaces a job that already has this name.
select cron.schedule(
  'owluna-notify',
  '* * * * *',
  $job$
  select net.http_post(
    url := s.url || '/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', s.secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') as url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'notify_secret') as secret
  ) s
  where s.url is not null and s.secret is not null;
  $job$
);
