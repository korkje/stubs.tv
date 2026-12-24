// How much one account may import (ADR-0028). Abuse bounds, not product
// limits: the biggest real TV Time libraries seen in prior importers are far
// below these. Oversized payloads are rejected, never truncated, because
// silent truncation would masquerade as a clean import.

/** Distinct shows, whether listed or only named by a watched episode. */
export const MAX_SHOWS = 5_000;
export const MAX_WATCHES = 150_000;
export const MAX_MOVIES = 10_000;
/** Rows in one import from anywhere. */
export const MAX_ROWS = 20_000;
/** Times one import takes answers from the user's AI agent. */
export const MAX_ANSWER_ROUNDS = 10;
/** Imports an account may start in 24 hours, failed ones included. */
export const MAX_PER_DAY = 5;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** An import still preparing after this long was cut off and never will be. */
const PREPARING_MS = 15 * 60 * 1000;

/** Imports started before this instant and still preparing are dead. */
export function preparingCutoff(now: number = Date.now()): string {
  return new Date(now - PREPARING_MS).toISOString();
}

/** What a job's status means to its owner, who never sees 'preparing'. */
export function shownStatus(
  job: { status: string; created_at: string },
  now: number = Date.now()
): "queued" | "running" | "done" | "failed" {
  if (job.status !== "preparing")
    return job.status as "queued" | "running" | "done" | "failed";
  return new Date(job.created_at) < new Date(preparingCutoff(now))
    ? "failed"
    : "queued";
}

/** Every show an import would add, counted once. */
export function distinctShows(
  shows: { tvdb: number }[],
  watches: { tvdb: number }[]
): number {
  return new Set([...shows, ...watches].map((row) => row.tvdb)).size;
}
