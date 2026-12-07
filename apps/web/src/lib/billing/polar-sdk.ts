/**
 * The Polar SDK at the API version this app is written against (ADR-0013).
 * Everything that talks to Polar imports it from here, so the version is
 * named in this one place.
 *
 * Polar's API is versioned by date, and the SDK ships one client per
 * version: the import path picks the `Polar-Version` header every request
 * sends and the types every response and webhook payload is read as.
 * Moving to a newer version is changing the path below and following the
 * type errors. The webhook endpoint carries its own version, set on
 * Polar's side, and has to move with it.
 *
 * Polar retires a version at the second release after it, with a 404.
 *
 * No server-only import here, so lifetime.ts and the tests can use it.
 */
export { createPolar, errors, webhooks } from "@polar-sh/sdk/2026-10";
export type { Polar, models } from "@polar-sh/sdk/2026-10";

/** The version the import path above names. A test holds the two together. */
export const POLAR_API_VERSION = "2026-10";
