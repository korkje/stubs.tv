-- An import is reserved before it writes anything (ADR-0028).
--
-- commitImport used to add an import's titles to the shared catalogue first
-- and create its job after, so the one-open-import rule, and any daily limit
-- next to it, came too late to stop the writes. The job now comes first, as
-- 'preparing', and becomes 'queued' once everything it needs is in place.
-- The worker only takes queued and running jobs, so it also can't pick up a
-- job that is still being filled and finish it early.

alter table public.import_jobs
  drop constraint import_jobs_status_check,
  add constraint import_jobs_status_check
    check (status in ('preparing', 'queued', 'running', 'done', 'failed'));

-- One open import per account, the ones being prepared included.
drop index public.import_jobs_one_open_per_user;
create unique index import_jobs_one_open_per_user
  on public.import_jobs (user_id)
  where status in ('preparing', 'queued', 'running');

-- For counting an account's imports over the last day.
create index import_jobs_user_created_idx
  on public.import_jobs (user_id, created_at);
