import "server-only";

import { createPolar, type Polar } from "@/lib/billing/polar-sdk";

let client: Polar | undefined;

/**
 * Polar SDK client, shared across the checkout and webhook routes.
 *
 * The organization access token already scopes every call to the stubs-tv
 * organization. POLAR_SERVER selects sandbox or production so environments
 * switch with configuration alone — never hardcode the server here. The
 * API version is the opposite: pinned in code (lib/billing/polar-sdk.ts),
 * because the code is typed against one.
 *
 * The SDK gives up on a request after 5 seconds unless told otherwise.
 * The longer timeout keeps a slow answer from Polar from failing a
 * purchase or an account deletion that would have gone through.
 */
export function getPolarClient(): Polar {
  if (client) return client;

  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  const server = process.env.POLAR_SERVER;

  if (!accessToken || (server !== "sandbox" && server !== "production")) {
    throw new Error(
      "POLAR_ACCESS_TOKEN and POLAR_SERVER (sandbox|production) must be set for payments"
    );
  }

  client = createPolar({ accessToken, environment: server, timeout: 15 });
  return client;
}
