# AGENTS.md — instructions for AI coding agents

This file is the shared entry point for every AI environment used on this
project (Claude Code, Codex, Mistral, CLI/desktop/cloud). Read it before doing
anything else; keep it and the docs it points to up to date.

## What this project is

**stubs.tv** — a webapp for tracking watched movies and TV shows. The
domain is the brand ("always stubs.tv", see docs/VISION.md — Name).
Search titles, follow shows/actors/directors, mark episodes/seasons/movies as
seen, and view watch-history analytics. See [docs/VISION.md](docs/VISION.md).

## Ground rules

1. **Documentation is load-bearing.** The owner works on this from multiple
   agent environments. Any plan, decision, or convention that isn't written
   into the repo is lost. When you make or change an architectural decision,
   add or update an ADR in `docs/decisions/` in the same change.
2. **Don't relitigate decided things.** The ADRs in `docs/decisions/` are
   settled unless the owner explicitly reopens one. Read them before proposing
   stack changes.
3. **Everything must scale without rearchitecting.** Prefer choices that work
   at 10 users and 100k users. No tech that requires a rewrite to grow.
4. **Self-hosting is a feature.** The repo must stay runnable locally
   (`npm install` + `supabase start` + `npm run dev`) and as a plain
   container (root `Dockerfile` + `docker-compose.yml`, ADR-0021,
   docs/SELF-HOSTING.md). Don't introduce dependencies on services that
   can't be substituted or mocked locally without documenting the escape
   hatch, and anything that only exists as a Cloudflare binding or cron
   trigger needs its Node-runtime counterpart (today: `INTERNAL_CRON=true`
   mirrors the `wrangler.jsonc` schedule in-process). `SELF_HOSTED=true`
   removes the paywall entirely (ADR-0019), so no Polar config is ever
   required.
5. **Privacy by design.** EU-based users, GDPR applies. Store minimal PII,
   keep user data exportable and deletable. See [docs/PRIVACY.md](docs/PRIVACY.md).
6. **Metadata goes through the provider abstraction.** Never leak TVDB IDs or
   TVDB API shapes outside the ingestion layer; everything downstream uses our
   internal IDs. See ADR-0004 and [docs/DATA-MODEL.md](docs/DATA-MODEL.md).
   The credit in the site footer is the one deliberate exception — TheTVDB's
   terms require it, so don't "clean it up" (see ARCHITECTURE.md — Metadata
   ingestion).

## Stack (decided — ADRs in docs/decisions/)

- **Next.js** (App Router, TypeScript strict), single app in `apps/web` that
  serves marketing pages, the webapp, and admin routes.
- **Radix UI Themes** for all UI. Use its components and tokens before
  reaching for custom CSS; do not add another component library.
  Light/dark/system is handled by `next-themes`, which puts a `dark` class on
  `<html>` for Radix's dark palette to key off — so the root `<Theme>` must
  keep its default `appearance="inherit"`. Setting `appearance` explicitly
  pins the app to one mode and silently breaks the switcher.
- **Cloudflare Workers** hosting via `@opennextjs/cloudflare`, on the
  **paid** plan (ADR-0016): 30s CPU and 10,000 subrequests per invocation,
  10 MiB gzipped bundle (measure with `npx wrangler deploy --dry-run`).
  Two free-plan-era habits remain deliberate policy:
  - **Keep request-path rendering small** — paginate, collapse, move
    aggregation into SQL. The paid CPU budget is for background work
    (imports, refresh), not heavier pages; interactive latency still pays
    for every render, and every server action calling `revalidatePath`
    re-renders the whole route.
  - **Background jobs stay batched and resumable** rather than trusting one
    invocation to finish (see /api/refresh and /api/import/run).
- **Supabase** (EU region) for Postgres and Auth. Row Level Security on all
  user-data tables. Schema changes go through migrations in `supabase/`.
- **TheTVDB v4** as the only metadata provider for now, behind an abstraction.
- **Node (LTS) + npm workspaces** monorepo — no pnpm, no Deno- or
  Bun-specific files.
- **`packages/metadata`** holds the provider abstraction and TheTVDB client
  and must never import Supabase; **`packages/db`** holds generated schema
  types. The service-role key is used only by ingestion
  (`apps/web/src/lib/metadata/`), the import queues
  (`apps/web/src/lib/import/` and the `/api/import/run` worker, ADR-0022 —
  users read their import rows but only the server writes them, so every
  write there scopes by `user_id` itself), the Polar billing webhook
  (`apps/web/src/app/api/webhook/polar/`), account deletion and the
  settings page's other signed-in GoTrue calls
  (`apps/web/src/lib/settings/actions.ts`, ADR-0017; the password email and
  delete's password check use it because GoTrue exempts admin credentials
  from CAPTCHA, ADR-0024), and the calendar
  feed (`apps/web/src/app/api/calendar/`, ADR-0018 — no session exists,
  the URL token is the credential).

## Conventions

- TypeScript everywhere, `strict: true`, no `any` without a comment saying why.
- Package manager is **npm**; tasks are plain `package.json` scripts.
- Database schema changes are Supabase migration files — never applied by hand.
- Dates/times in UTC in the database; convert at the edge for display.
- Route handlers build absolute URLs (redirects, callback URLs) from
  `requestOrigin(request)` in `lib/request-origin.ts`, never from
  `request.url`'s origin — the standalone Node server (ADR-0021) reports
  its listen address there, not the host the browser used.
- Anything that sends `CRON_SECRET` must not derive its target from
  request headers; see `lib/import/kick.ts`.
- Create Supabase clients only through `apps/web/src/lib/supabase/` (server,
  middleware, service). Their fetch carries the per-visitor limit on GoTrue
  calls (ADR-0026), which is needed because GoTrue sees every visitor as the
  Worker's one address. A client built anywhere else skips it.
- Keep the marketing site, app, and admin in `apps/web` until there's a
  concrete reason to split (that reason becomes an ADR).

## Doc map

- [docs/VISION.md](docs/VISION.md) — product, users, monetization
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system design and data flow
- [docs/DATA-MODEL.md](docs/DATA-MODEL.md) — schema draft
- [docs/ROADMAP.md](docs/ROADMAP.md) — phases and current status
- [docs/PRIVACY.md](docs/PRIVACY.md) — GDPR strategy
- [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md) — running your own instance
- [docs/decisions/](docs/decisions/) — ADRs
- [docs/plans/](docs/plans/) — specs for work that is planned but not
  started, written to be picked up cold

## Commands (run from the repo root)

- `npm run dev` — Next.js dev server
- `npm run typecheck` / `npm run lint` / `npm run build`
- `npm run preview` — OpenNext build + local Workers preview
- `docker compose up -d --build` — the self-hosting image (ADR-0021); a
  root `.env` (from `.env.example`) supplies the build args and runtime env
- Production deploys run from GitHub Actions on push to main (see
  docs/DEPLOYMENT.md) — do NOT deploy from a local machine;
  `npm run deploy` is a break-glass escape hatch only
- `npx supabase start` — local Supabase stack (needs Docker); copy the
  printed URL/anon key into `apps/web/.env.local` (see `apps/web/.env.example`)
- `npx supabase db reset` — reapply all migrations from scratch, then run
  `supabase/seed.sql`, which mints the local dev account
  (dev@stubs.local / password) with `plan = 'comp'` — public signups are
  `free` with a 30-day trial (ADR-0027) and read-only after it, so the comp
  grant is what keeps every write path testable locally. Local only: never
  `db reset --linked`.
- `npm run db:types` — regenerate `@stubs/db` types after a migration
  (requires local Supabase running); commit the result

## Database gotchas (learned the hard way)

- **Always grant explicitly in migrations.** This project's Postgres grants
  anon/authenticated/service_role *no* table privileges by default — only
  REFERENCES/TRIGGER/TRUNCATE. An RLS `select` policy with no matching
  `grant select` silently returns nothing, and `service_role` cannot write at
  all without `grant … to service_role`, despite bypassing RLS. Every new
  table needs both its policies and its grants. That is the local stack's
  behaviour; production's defaults have already proven different for
  functions (next point), so never rely on defaults in either direction.
- **`revoke execute … from public, anon, authenticated`, then grant back.**
  Every new function starts closed and gets EXECUTE only for the roles that
  call it (re-grant `service_role` for server-only ones). Revoking from
  PUBLIC alone is not enough: production's default privileges granted anon
  and authenticated EXECUTE directly, which a PUBLIC revoke never removes, so
  until 2026-09-23 every function there, SECURITY DEFINER ones included, was
  callable by anyone with the publishable key. Migration 20260923190000
  closed that and removed the direct grants from production's defaults, but
  PUBLIC still gets EXECUTE on every new function (Postgres's built-in
  default), so keep revoking from all three.
- **Check Postgrest errors.** supabase-js returns `{ data, error }` instead of
  throwing; ignoring `error` makes a permission failure look like a no-op —
  or, on a read, like an empty result (an unapplied migration once spent a
  debugging session disguised as "No shows match these filters"). The
  convention: every query checks `error` and **throws** with a message naming
  what failed. Ingestion routes writes through its `check()` helper; server
  components throw inline and land on the route-group error boundary
  (`app/app/error.tsx`), which shows the digest that ties a user report to
  the worker's logs.

## Measuring things locally

- **Never run `next build` or a second `next start` while the dev server is
  up.** They all share `apps/web/.next`, and rebuilding underneath a running
  server makes it serve 503s for RSC payloads — which looks exactly like an
  application bug. Stop the dev server first, or accept that any measurement
  taken that way is worthless.
- Client-side navigation behaviour (prefetching, the router cache) differs
  substantially between `next dev` and a production build. Never conclude
  anything about caching from dev.

## Known workarounds

- `apps/web/src/middleware.ts` uses the deprecated edge middleware convention
  instead of Next 16's `proxy.ts`, because @opennextjs/cloudflare doesn't
  support Node-runtime middleware yet
  (https://github.com/opennextjs/opennextjs-cloudflare/issues/962). Rename to
  proxy.ts when that issue is fixed.

## Next up

Nothing is claimed — the header of [docs/ROADMAP.md](docs/ROADMAP.md) names
the open gaps (people, analytics, the rest of the cache lifecycle); ask the
owner before picking one up.

## Current status

Live at stubs.tv. Search, follows, ratings, and marking episodes, seasons,
shows and movies as seen all work, on phone and desktop. The home page is
the up-next feed (unwatched episodes of followed shows, centered on today,
filterable), kept fresh by the hourly refresh cron (ADR-0010). Metadata
comes from TheTVDB behind the provider abstraction, cached in Postgres.
TV Time exports import end-to-end (ADR-0015): parsed in the browser,
previewed free at /import/tv-time, committed as a background job with a
reconciliation report. Netflix's file or a CSV list is read in the browser
too, matched by title, and waits in an inbox (ADR-0029). GDPR export and deletion are self-serve (ADR-0017);
there's a tokenized iCal feed (ADR-0018) and a self-hosted mode that
removes the paywall (ADR-0019).

Known gaps, all recorded in [docs/ROADMAP.md](docs/ROADMAP.md): ingestion
still runs inside the request path when a title is first opened, and a
watched date is stored but surfaced nowhere.
