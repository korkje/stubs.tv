# ADR-0013: Polar as merchant of record for payments

- Status: accepted
- Date: 2026-08-17

## Context

stubs.tv is moving to paid plans (see docs/VISION.md — monetization): a
hidden free tier for friends & family, monthly and annual subscriptions,
and a one-time lifetime pass, priced per-currency in USD/EUR/NOK. Selling
to EU consumers means VAT registration and remittance in every buyer
country — a non-starter for a solo project. A merchant of record (MoR)
sells to the customer itself and owns that tax liability.

Candidates were Polar, Paddle, and Lemon Squeezy (all MoR), or Stripe
directly (not MoR — VAT stays our problem). Polar is developer-first,
API-complete (products, checkouts, discounts, webhooks), supports
per-currency prices on one product, subscription trials, and hosts both
the checkout and the customer portal so the app carries no billing UI.
Fees (Starter plan, 2026): 5% + 50¢ per transaction, +1.5% non-US cards.

## Decision

Use Polar (polar.sh) as merchant of record, integrated with
`@polar-sh/sdk` directly (no per-framework adapter):

- `apps/web/src/lib/polar.ts` — one lazily-constructed SDK client;
  `POLAR_SERVER` picks sandbox vs production, never hardcoded.
- `apps/web/src/lib/billing/polar-sdk.ts` — the one place that names
  the API version; everything else imports the SDK through it.
- `GET /checkout?products=<id>` — creates a Polar checkout and redirects
  to the Polar-hosted page. Polar shows its own confirmation, then its
  success URL returns the customer to `/app` (origin-derived, so it works
  self-hosted too).
- `POST /api/webhook/polar` — signature-verified (Standard Webhooks)
  ingest of `order.paid`, `order.refunded` (added 2026-09-23) and
  `customer.state_changed`; this is the only path by which payment state
  enters the app.
- Customer portal is Polar-hosted (emailed to customers) — no app code.

Entitlements are driven from webhook events into Postgres (the `billing`
table plus `profiles.plan`, see DATA-MODEL.md), so the app reads access
rights from its own database, never from Polar in the request path. The
checkout route requires login and sets Polar's `external_customer_id` to
the app's user id; webhook events carry it back, and that is the entire
user↔customer mapping. `plan = 'comp'` accounts are never downgraded by
the sync — a comp account that checks out gains a billing row (any Polar
activity does), but only upgrades apply to it; comp is granted and
revoked by hand alone.

The lifetime pass is granted per order, so it is taken back per order: a
full refund of a lifetime order (Polar also issues these itself to head off
chargebacks) revokes the pass unless another lifetime order still stands,
which the handler asks Polar for. That lookup runs in the webhook, not the
request path, and a partial refund keeps the pass. A refund only ever
downgrades.

The API version is pinned (added 2026-12-07). Polar versions its API by
date and serves a request that names no version with whichever is
current, which moves every quarter. The 1.x SDK ships one client per
version, picked by import path: `lib/billing/polar-sdk.ts` re-exports
`@polar-sh/sdk/2026-10`, which sends `Polar-Version: 2026-10` on every
call and types every response and webhook payload as that version. The
version changes when we change that path. The webhook endpoint has its
own `api_version`, set on Polar's side and recorded in the private setup
record; a version change has to move both.

The trigger was 2027-01 becoming current in January 2027: it drops
`product_price_id` from checkout responses, which the 0.49 SDK then in
use required, so an unpinned `/checkout` would have started throwing.
The first fix was a `Polar-Version` header on that SDK; the move to 1.x
followed the same day, because 0.x is archived and has no models past
2026-04.

## Consequences

- Polar owns VAT/MVA compliance, invoicing, and the checkout/portal UX;
  we ship no billing UI and store no payment data (GDPR surface stays
  minimal — Polar is a processor/controller for billing PII).
- Self-hosting escape hatch (ground rule 4): payments are optional —
  with the Polar env vars unset the app runs fine, the routes just 500
  on use; `POLAR_SERVER=sandbox` points at Polar's sandbox for local
  work. A different provider would touch only `lib/polar.ts`, the two
  routes, and the webhook handlers.
- The deployed Worker needs `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`
  and `POLAR_SERVER` as Cloudflare secrets. The token needs `orders:read`
  for the refund lookup, and the webhook endpoint must subscribe to
  `order.refunded` as well as the other two events. The setup record (resource
  ids, dashboard checklist) lives in the private ops repo — POLAR_SETUP.md
  there, moved out before this repo went public.
- Production and sandbox are separate Polar environments with separate
  tokens, products, and webhooks; ids in one do not exist in the other.
- The pin expires. Polar retires a version at the second release after
  it and then answers it with a 404, so 2026-10 is due to go when
  2027-04 ships (around April 2027). Before then: read Polar's changelog
  for 2027-01, change the import path in `lib/billing/polar-sdk.ts`, fix
  what the types flag, and set the webhook endpoint's `api_version` to
  match.
- The 1.x SDK does not validate what Polar sends. Responses and webhook
  payloads are read as the pinned version types them, and
  `validateEvent` checks only the signature and that the event type is
  known. A shape the types don't describe shows up as a runtime error in
  the handler (a 500, which Polar retries), not as a validation error.
- The 1.x SDK gives up on a request after 5 seconds by default; the
  client sets 15, so a slow answer from Polar doesn't fail a purchase.
  It makes no retries, as before.
- Fee structure favors annual/lifetime over cheap monthly (50¢ fixed fee
  is ~23% of a $2.95 monthly), which shaped the pricing tiers.
