import { HTTPClient, type Fetcher } from "@polar-sh/sdk";

/**
 * The Polar API version every request asks for (ADR-0013).
 *
 * Polar's API is versioned by date. A request that names no version gets
 * whichever one is current, and that moves every quarter, so an unpinned
 * client changes behaviour on Polar's schedule rather than ours. The
 * response models in the installed SDK match this version: under 2027-01
 * a checkout response drops a field the SDK requires, and creating one
 * would throw.
 *
 * Polar retires a version two releases after it, with a 404. Moving this
 * on means checking the SDK's models against the new version first. The
 * webhook endpoint carries its own version, set on Polar's side.
 */
export const POLAR_API_VERSION = "2026-10";

/**
 * An HTTP client for the Polar SDK that stamps the pinned version on every
 * request. The SDK has no version option, so the header goes on here.
 *
 * Lives outside lib/polar.ts so it stays free of the server-only module
 * graph and unit-testable, as lifetime.ts does.
 */
export function versionedHttpClient(fetcher?: Fetcher): HTTPClient {
  return new HTTPClient(fetcher ? { fetcher } : {}).addHook(
    "beforeRequest",
    (request) => {
      request.headers.set("Polar-Version", POLAR_API_VERSION);
    }
  );
}
