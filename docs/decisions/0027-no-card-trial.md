# ADR-0027: New accounts get a 30-day trial without a card

- Status: accepted
- Date: 2026-12-22
- Amends: ADR-0014 (decision 2, "public signups start read-only")

## Context

Under ADR-0014 a new account could look but not track a single episode until
it had been through checkout. The annual plan's free month in Polar was meant
to cover "try before you buy", but it asks for a card first, and it put the
card in front of the TV Time import, the best reason to sign up.

A writable tier that stays free is still rejected for ADR-0014's reason: no
feature gates exist, so it would give the whole product away.

## Decision

1. **A new account has full access for 30 days**, import included, without a
   card. Then it is read-only, as ADR-0014 describes. 30 days because weekly
   shows need a few weeks before the feed earns its place.
2. **The trial is a date, not a plan.** `profiles.trial_ends_at` defaults to
   30 days after the account is created, and `plan` stays `free`. Access is
   worked out from the two in `lib/billing/access.ts`, the only place that
   does so. Users can read the date but hold no grant to change it.
3. **Checkouts decline Polar's trial** (`allow_trial: false`). Two free months
   in a row, both called "trial", would be confusing. The free month on the
   annual product can stay as it is; subscriptions already in it are not
   affected, because only new checkouts change.
4. **The app mentions the trial only in its last week**, with the end date and
   no countdown. It sends no reminder email.

## Consequences

- Nothing runs when a trial ends, so there is no cron job and nothing extra
  to self-host. The Polar webhook is unchanged: someone who subscribes and
  cancels within the trial falls back to what is left of it.
- An import queued before the trial ends still finishes, since the gate is on
  committing it.
- Deleting the account and signing up again gives a new trial. Preventing it
  would mean keeping something about deleted users (against ADR-0017).
- Import, export and leave is now possible without a card. ADR-0015 argued
  against being a free converter; the size caps are what limits it.
- Paying before the trial ends gives up the remaining days. The plans page
  shows the date and says there is no need to.
- A checkout started from a link made in Polar's dashboard, not through
  `/checkout`, still offers the product's free month.
