# ADR-0028: Provider calls and imports are limited per account

- Status: accepted
- Date: 2026-12-22

## Context

Every account shares one TheTVDB key and one title catalogue. Since ADR-0027
anyone can also import without a card. Nothing kept one account from spending
either for everyone:

- Searches and opened titles had no limit per account (finding 4 in the
  review of 2026-09-30).
- An import could name 150,000 shows, because the cap of 5,000 only counted
  the ones in its show list, not those named by a watched episode.
- Titles were added to the catalogue before the check that an account has no
  other import open, so refused imports still wrote.

## Decision

1. **40 searches and 40 fetched titles a minute per account**, on one Workers
   Rate Limiting binding (`PROVIDER_CALLS`), counted apart. Only calls that
   reach TheTVDB count: opening a title we hold fresh is free. A person can't
   reach either by hand.
   - A refused search says to wait a minute.
   - A refused title keeps what we hold. It is fetched on a later visit, or by
     the hourly refresh if it is followed.
   - Like the auth limits (ADR-0026) it fails open, and Node self-hosting has
     none. The hourly refresh and the import worker are not counted.
2. **Five imports in 24 hours per account**, failed ones included, and the
   5,000 shows count every distinct show.
3. **An import is reserved before it writes.** Its job is created first, as
   `preparing`, and becomes `queued` once everything is in place. The unique
   index on open jobs covers it, so of several attempts at once only one goes
   on. A job still preparing after 15 minutes was cut off; the next attempt
   marks it failed.
4. **Refusals are returned, not thrown.** Production replaces the message of
   an error thrown in a server action, so nobody would have seen the reason.

## Consequences

- The worker can no longer pick up an import that is still being written and
  finish it early.
- An account can still add up to 15,000 made-up titles per import. TheTVDB
  doesn't know them, so they stay rows that no search shows.
- Writing one's own watches or follows straight through the database API is
  still unlimited (ADR-0014, decision 3). Usage alerts in Supabase are what
  would show it.
- The counters are kept per Cloudflare location and are approximate, which
  suits a guard.
