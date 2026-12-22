# Plan: a 30-day trial without a card

Status: **built 2026-12-22** (ADR-0027 records the decisions). Kept for the
reasoning. All four decisions at the bottom went the suggested way. One thing
changed on the way: Polar needed no change by hand, because a checkout can
decline its product's trial (`allow_trial: false`).

## What it is

A new account has full access for 30 days, import included, without a card.
After that it is read-only, exactly as unpaid accounts are today: nothing is
deleted, everything stays visible and exportable, and a plan turns writing
back on.

Today nobody can track a single episode without going through checkout. The
annual plan's free month still asks for a card, and the TV Time import, our
best reason to sign up, stops at the plans page.

This is still not a writable free tier. ADR-0014's reason for rejecting that
(no feature gates, so it would give the whole product away) stands.

## How it works

**A date, not a new plan.** `profiles.trial_ends_at` says when the trial
ends, and `plan` stays `free` throughout. An account can write when:

    plan is comp or paid, or trial_ends_at is in the future

- Nothing has to run when a trial ends, so there is no cron job, on
  Cloudflare or self-hosted.
- The Polar webhook needs no change. It writes `plan` and never touches the
  date. Someone who subscribes and cancels during the trial falls back to
  what is left of it.
- Users can read the date but not change it: `authenticated` holds column
  grants on `profiles`, and this column does not get one.
- An import that is already queued when the trial ends still finishes. The
  gate is on committing it; the worker runs as the service role.

**The clock starts when the account is created.** Starting at the first
tracked episode is kinder to someone who signs up and forgets, but every
write path would then have to start the clock.

## Work items

1. **Migration.** Add `trial_ends_at timestamptz`, set it for existing
   accounts (decision 3), then make `now() + interval '30 days'` the default.
   In that order, or every existing row gets the default. Recreate
   `export_user_data()` with the date in it, and keep its grants.
2. **One access rule.** A pure `accessFor(profile, now)` returning `full`,
   `trial` or `read-only`, with unit tests. It replaces the separate `plan`
   comparisons in `lib/plan.ts`, the `/app` layout, the plans page and
   settings. A missing profile is read-only. Self-hosted instances still skip
   it (ADR-0019).
3. **In the app.**
   - Banner: nothing for most of the trial. In the last 7 days, one calm line
     with the end date and a link to the plans. After it, today's read-only
     banner. No countdown.
   - Settings, Billing: "Trial", the end date, and that no card is stored.
   - Plans page: say what the account has now and until when.
4. **Words.** Sign-up, front page (hero line and FAQ), the pricing cards, the
   importer's "create an account" step, `ReadOnlyBanner`, and the terms.
5. **Polar**, if decision 2 is yes: remove the trial from the annual product,
   in sandbox and then production. By hand, at release.
6. **Docs.** New ADR and its row in the index, a "superseded in part" note on
   ADR-0014, and VISION, DATA-MODEL, PRIVACY (one more stored field), ROADMAP
   and README.

## Checks

- Unit: each plan with no date, a past date, a future date and the exact
  moment it ends.
- Local database: a new account gets 30 days; a user cannot change their own
  date; existing `comp` and `paid` accounts are unaffected.
- Browser: sign up, follow, tick and import without a card. Then move the
  date into the past: writes go to the plans page, and history and export
  still work. Banner at 20 days, at 5 days and after the end.
- Webhook, against the sandbox: subscribe during a trial, cancel, and land
  back on what is left of it.

## Release

One pull request. The pipeline runs the migration before the deploy, and the
old code ignores the new column, so the order is safe. If the Polar trial
goes, change production right after the deploy: until then the annual
checkout still gives a free month the site no longer mentions, which errs in
the customer's favour.

Rolling back is a revert of the app code. The column can stay.

## What we accept

- **Repeat trials.** Deleting the account and signing up again gives a new
  trial. Preventing that means keeping something about deleted users, which
  is worse than the problem. Turnstile and email confirmation still apply.
- **Import, export, leave.** The trial makes it possible to use us as a free
  TV Time converter, which VISION argued against. The annual plan's free
  month already allows it; this removes the card. The import size caps stay.
- **Paying early loses the remaining days.** The plans page shows the end
  date, so nobody has to pay before it.
- **The gate stays in the app**, not in RLS (ADR-0014, decision 3).

## Not included

- **Reminder emails.** The app sends no email of its own today, and this is
  not the reason to start.
- **Trial statistics.** Counting accounts against `billing` rows in SQL
  answers whether it works.
- **Keeping the import destination through email sign-up.** `next` is lost in
  the confirmation mail, so someone coming from the TV Time page lands on
  `/app` rather than the importer. Google and Apple sign-in should carry it.
  Worth fixing before a launch post, as its own change.

## Decisions

1. **Length?** Suggested: 30 days. Weekly shows need a few weeks before the
   feed earns its place.
2. **Drop the annual plan's free month in Polar?** Suggested: yes. Otherwise
   it is two free months and two different things called "trial". Check first
   that people already in a Polar trial keep it.
3. **Existing read-only accounts?** Suggested: 30 days from release for those
   that never had a `billing` row, so they get what a new account gets.
4. **Reverse ADR-0014's "starts read-only"?** The plan depends on it.
