-- Close the loop on care requests: track when the partner acknowledged a request
-- and when the requester was quietly notified of the partner's response.
-- Safe to run twice: every statement is idempotent.

alter table public.care_requests
  add column if not exists acknowledged_at timestamptz,
  add column if not exists response_notified_at timestamptz;

-- Backfill existing acknowledged/resolved rows so migrating never sends stale pushes.
update public.care_requests
set response_notified_at = coalesce(resolved_at, created_at)
where status in ('acknowledged', 'resolved')
  and response_notified_at is null;

-- Partner can stamp acknowledged_at when marking a request "On my way".
-- response_notified_at stays service_role only (like notified_at).
grant update (acknowledged_at) on public.care_requests to authenticated;

create index if not exists care_requests_response_unnotified_idx
  on public.care_requests (created_at)
  where status in ('acknowledged', 'resolved') and response_notified_at is null;
