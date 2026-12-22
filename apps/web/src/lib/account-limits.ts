import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { RateLimiter } from "./auth/rate-limit";

/**
 * How often one account may make us call the metadata provider (ADR-0028).
 * All of stubs.tv shares one TheTVDB key, so without this a single script
 * could spend it for everyone. The limit is set on PROVIDER_CALLS in
 * wrangler.jsonc, well above what a person can reach by hand.
 */

/** Searching, and fetching a title we don't hold fresh. Counted apart. */
export type ProviderCall = "search" | "title";

/**
 * Spends one of the account's calls; false when it has none left. The user
 * can be given as a lookup, so that nobody pays for one where there is no
 * limiter. Allows everything there: next dev and Node self-hosting.
 */
export async function mayCallProvider(
  call: ProviderCall,
  userId: string | (() => Promise<string | null>),
  limiter: RateLimiter | null = workerLimiter()
): Promise<boolean> {
  if (!limiter) return true;
  const account = typeof userId === "string" ? userId : await userId();
  if (!account) return false;
  try {
    return (await limiter.limit({ key: `${call}:${account}` })).success;
  } catch (error) {
    // A guard, not a gate: a broken counter must not stop everyone's search.
    console.error(
      `provider call limiter failed: ${error instanceof Error ? error.message : String(error)}`
    );
    return true;
  }
}

function workerLimiter(): RateLimiter | null {
  try {
    const env = getCloudflareContext().env as { PROVIDER_CALLS?: RateLimiter };
    return env.PROVIDER_CALLS ?? null;
  } catch {
    // Node self-hosting (ADR-0021) has no Cloudflare context.
    return null;
  }
}
