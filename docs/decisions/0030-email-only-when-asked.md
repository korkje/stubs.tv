# ADR-0030: The app emails only when asked, through its own binding

- Status: accepted
- Date: 2026-12-25

## Context

A long import takes about 20 minutes, and nothing says when it is ready. The
only email so far is sign-in email, which Supabase sends over SMTP (ADR-0009).
The Worker had no way to send any itself.

## Decision

1. **One email, asked for per import.** A box on the import form, never ticked
   beforehand. That is the consent docs/PRIVACY.md asks for, and it covers this
   import only. There is no setting to turn off later and no list to leave.
2. **Numbers, no titles.** The email says how much was added and how much
   waits, and links to the import. What someone watched stays out of it.
3. **The Worker's `send_email` binding**, not another key or service. It is the
   same Cloudflare Email Service, sender domain and monthly allowance as the
   sign-in emails. The binding may only send as `noreply@stubs.tv`.
4. **Never offered where it can't be kept.** The box shows only when the
   binding, `EMAIL_FROM` and `SITE_URL` are all there. Node self-hosting has no
   binding, so it has no box.
5. **At most one.** The import worker clears the job's `email_when_done` before
   it sends. It looks for finished imports on every run, so a run that is cut
   off before that only delays the email. Cloudflare's passing errors, such as
   a spent daily limit, put the wish back, for two days.

## Consequences

- An account can only cause email to its own address, five a day at most (the
  limit on imports, ADR-0028).
- These emails count towards the same daily limit as the sign-in emails. They
  are few, but a new kind of email should weigh that first.
- A run cut off between clearing the wish and sending loses the email. The
  import itself says it is done, so that is better than two.
- Sending answers from an agent (ADR-0029) looks titles up again without
  another email.
