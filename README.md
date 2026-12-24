# stubs.tv

Keep track of the movies and TV shows you watch, episode by episode: search, follow shows and people, mark things as seen, and see what you have watched.

> The name refers to movie ticket stubs: this is like keeping a box of them, but for everything — TV included.

**Domain:** [stubs.tv](https://stubs.tv) · **Status:** live

## Why

The tracking service the owner relied on for years went offline one day and took all its watch history with it. stubs.tv is the replacement: better UI, movies included, and — because it's fair-source and self-hostable — your data can never vanish with someone else's server.

## What it does

- **Search** movies and TV shows (metadata from TheTVDB)
- **Follow** shows to keep up with them
- **Track** what you've seen — per episode, season, show, or movie — and rate anything
- **Up next** — the home page is a feed of unwatched episodes of followed shows, centered on today
- **Calendar** — a per-user iCal feed your calendar app subscribes to
- **Import** — bring your Netflix history, a CSV list or a TV Time export, previewed in the browser before anything is sent
- **Own your data** — one-click JSON export and self-serve account deletion

Still to come, per [docs/ROADMAP.md](docs/ROADMAP.md): following actors and
directors, and the analytics (total watch time, era heatmaps — "you love 80s
sitcoms").

## Stack (decided — see [docs/decisions/](docs/decisions/))

| Layer | Choice |
|---|---|
| Framework | Next.js (TypeScript), single app for marketing + webapp + admin |
| UI | Radix UI **Themes** (the full component library) |
| Hosting | Cloudflare Workers via the OpenNext adapter |
| Database + Auth | Supabase (Postgres, EU region) |
| Metadata | TheTVDB v4, behind a provider abstraction |
| License | [FSL-1.1-Apache-2.0](LICENSE.md) (fair source) |

## Repository layout

```
apps/web/               Next.js app — marketing pages, the webapp, admin routes
packages/metadata/      Provider abstraction + TheTVDB client (no Supabase)
packages/db/            Generated database types
packages/title-match/   Finds the film or episode behind a line of history (pure)
packages/tvtime-import/ TV Time export parser (pure, fixture-tested)
supabase/               Database migrations and local config
docs/                   All planning and architecture documentation
```

## Documentation map

| Doc | What's in it |
|---|---|
| [docs/VISION.md](docs/VISION.md) | Product vision, features, monetization plan |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, hosting, data flow |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Draft database schema |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phased plan from MVP to paid plans |
| [docs/PRIVACY.md](docs/PRIVACY.md) | GDPR strategy |
| [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md) | Run your own instance with Docker Compose |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | CI/CD setup for stubs.tv itself — all deploys run from GitHub Actions |
| [docs/decisions/](docs/decisions/) | Architecture Decision Records (ADRs) |
| [AGENTS.md](AGENTS.md) | Instructions for AI coding agents |

## Running locally

Requires Node ≥24 (see `.nvmrc`) and Docker (for the local Supabase stack).

```sh
npm install
npx supabase start        # prints the local API URL and anon key
cp apps/web/.env.example apps/web/.env.local   # paste the anon key in
npx supabase db reset     # applies migrations and seeds a dev account
npm run dev               # http://localhost:3000
```

Sign in as **dev@stubs.local** / **password** — `supabase/seed.sql` mints
that account with full access. Signups are public, but new accounts
become read-only after a 30-day trial unless they pick a paid plan (or you
comp them from the Supabase dashboard), so the seeded account is the
convenient way in locally.

## Self-hosting

Self-hosting is a first-class path — see **[docs/SELF-HOSTING.md](docs/SELF-HOSTING.md)**.
One container (`docker compose up -d --build`), a Supabase project
(hosted free tier or your own), and a TheTVDB API key. `SELF_HOSTED=true`
removes the paywall: every account gets full access and the billing UI is
hidden, so no payment configuration is needed
([ADR-0019](docs/decisions/0019-self-hosted-mode.md)). The background
jobs that run as Cloudflare cron triggers on stubs.tv run in-process in
the container ([ADR-0021](docs/decisions/0021-docker-self-hosting.md)).
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) is the separate, Cloudflare
Workers pipeline stubs.tv itself uses.

## License

[FSL-1.1-Apache-2.0](LICENSE.md): free to use, self-host, modify, and contribute to. You may not offer it as a competing commercial product. Each release converts to Apache-2.0 two years after publication.
