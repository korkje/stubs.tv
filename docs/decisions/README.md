# Architecture Decision Records

One file per decision, numbered, never deleted. A superseded decision gets
`Status: superseded by ADR-XXXX` — history stays intact.

Template:

```markdown
# ADR-XXXX: Title

- Status: accepted | superseded by ADR-YYYY
- Date: YYYY-MM-DD

## Context
## Decision
## Consequences
```

| ADR | Decision |
|---|---|
| [0001](0001-nextjs-radix-themes.md) | Next.js + Radix UI Themes |
| [0002](0002-cloudflare-workers-hosting.md) | Host on Cloudflare Workers (OpenNext) |
| [0003](0003-supabase-postgres-auth.md) | Supabase for Postgres + Auth |
| [0004](0004-tvdb-behind-provider-abstraction.md) | TVDB only, behind a provider abstraction |
| [0005](0005-fsl-license.md) | FSL-1.1-Apache-2.0 license |
| [0006](0006-single-app-monorepo.md) | Monorepo with a single Next.js app |
| [0007](0007-node-npm-toolchain.md) | Plain Node + npm toolchain |
| [0008](0008-brevo-transactional-email.md) | ~~Brevo for transactional email~~ (superseded) |
| [0009](0009-mailjet-then-cloudflare-email.md) | Mailjet for email now, Cloudflare Email Service later |
| [0010](0010-cron-cloudflare-not-supabase.md) | Scheduled jobs run where their code lives |
| [0011](0011-recovery-token-spent-on-submit.md) | Recovery links land on a form; token spent on submit |
| [0012](0012-library-lazy-loading.md) | Library lists lazy-load through client-held pages |
| [0013](0013-polar-merchant-of-record.md) | Polar as merchant of record for payments |
| [0014](0014-open-signups-paywalled-writes.md) | Open public signups; free accounts are read-only |
| [0015](0015-import-parsed-client-side.md) | Third-party imports parsed in the browser, never uploaded |
| [0016](0016-workers-paid.md) | The worker runs on the Workers Paid plan |
| [0017](0017-gdpr-self-serve.md) | GDPR export and deletion are self-serve, in SQL and hard-deleted |
| [0018](0018-ical-url-as-credential.md) | The calendar feed authenticates by URL token |
| [0019](0019-self-hosted-mode.md) | Self-hosted mode removes the paywall behind an explicit flag |
| [0020](0020-email-identity-owned-in-sql.md) | Email/password sign-in state is kept true by our own SQL |
| [0021](0021-docker-self-hosting.md) | Self-hosting ships as a Docker image with an in-process scheduler |
| [0022](0022-import-queue-server-writes.md) | The import queue is written by the server only |
| [0023](0023-email-links-spent-on-click.md) | Email links land on a page; the token is spent on a click |
| [0024](0024-turnstile-on-auth-forms.md) | Auth forms carry a Turnstile token, and Supabase enforces it |
| [0025](0025-signup-password-set-by-mailbox.md) | Sign-up sets the password through the mailbox |
| [0026](0026-auth-calls-limited-per-visitor.md) | Auth calls are limited per visitor, in the Worker |
| [0027](0027-no-card-trial.md) | New accounts get a 30-day trial without a card |
| [0028](0028-limits-per-account.md) | Provider calls and imports are limited per account |
| [0029](0029-imports-wait-in-an-inbox.md) | Imports from anywhere wait in an inbox |
| [0030](0030-email-only-when-asked.md) | The app emails only when asked, through its own binding |
