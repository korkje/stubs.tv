-- "Email me when it's done", asked for per import (ADR-0030). Cleared by the
-- worker just before it sends, so that one import is one email at most.
-- Written by the server only, like the rest of the table (ADR-0022).
alter table public.import_jobs
  add column email_when_done boolean not null default false;
