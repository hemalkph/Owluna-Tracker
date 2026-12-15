-- Saving a day is an upsert on (user_id, log_date). Postgres needs UPDATE on every column
-- in the SET list, and PostgREST sets all sent columns, including log_date. RLS still limits
-- this to her own rows, and the unique key stops two logs landing on one date.
grant update (log_date) on public.daily_logs to authenticated;
