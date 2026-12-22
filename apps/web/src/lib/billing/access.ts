/**
 * What an account may do right now, from its plan and its trial (ADR-0027).
 * The one place that decides it: the write guard, the banner, the plans page
 * and settings all ask here, so they cannot disagree.
 *
 * Self-hosted instances have no paywall (ADR-0019); callers check that first.
 */
export type Access = "full" | "trial" | "read-only";

type AccessProfile = {
  plan: string;
  trial_ends_at: string | null;
};

const DAY = 24 * 60 * 60 * 1000;
/** How long before the end the app starts mentioning it. */
const NOTICE_DAYS = 7;

/** A missing profile is read-only: no row, no entitlement. */
export function accessFor(
  profile: AccessProfile | null | undefined,
  now: Date = new Date()
): Access {
  if (!profile) return "read-only";
  if (profile.plan === "comp" || profile.plan === "paid") return "full";
  return msLeft(profile, now) > 0 ? "trial" : "read-only";
}

/** True in the last week of a trial, the only time the app brings it up. */
export function trialEndsSoon(
  profile: AccessProfile | null | undefined,
  now: Date = new Date()
): boolean {
  return (
    !!profile &&
    accessFor(profile, now) === "trial" &&
    msLeft(profile, now) <= NOTICE_DAYS * DAY
  );
}

function msLeft(profile: AccessProfile, now: Date): number {
  if (!profile.trial_ends_at) return 0;
  return new Date(profile.trial_ends_at).getTime() - now.getTime();
}
