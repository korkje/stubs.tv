import { afterEach, describe, expect, it, vi } from "vitest";
import { createCheckout } from "./checkout";
import { createPolar } from "./polar-sdk";

/**
 * The real SDK client against a stubbed API that refuses the first
 * `refusals` requests; returns the bodies it was sent.
 */
function stubPolar(refusals = 0) {
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(await new Request(input, init).json());
      return bodies.length <= refusals
        ? Response.json({ detail: [] }, { status: 422 })
        : Response.json({ url: "https://polar.test/c" }, { status: 201 });
    }
  );
  return bodies;
}

const checkout = () =>
  createCheckout(
    createPolar({ accessToken: "polar_oat_test", environment: "sandbox" }),
    {
      products: ["annual"],
      userId: "user-1",
      email: "someone@example.com",
      successUrl: "https://stubs.test/app",
    }
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createCheckout", () => {
  it("declines Polar's own trial, which would come on top of ours", async () => {
    const bodies = stubPolar();
    expect(await checkout()).toBe("https://polar.test/c");
    expect(bodies).toEqual([
      {
        products: ["annual"],
        allow_trial: false,
        external_customer_id: "user-1",
        success_url: "https://stubs.test/app",
        customer_email: "someone@example.com",
      },
    ]);
  });

  it("declines it on the retry without an email too", async () => {
    const bodies = stubPolar(1);
    await checkout();
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toMatchObject({ allow_trial: false });
    expect(bodies[1]).not.toHaveProperty("customer_email");
  });
});
