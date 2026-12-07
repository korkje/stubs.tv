import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createPolar, errors, POLAR_API_VERSION, webhooks } from "./polar-sdk";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the pinned SDK", () => {
  it("asks Polar for the version this module names", async () => {
    const seen: Headers[] = [];
    vi.stubGlobal("fetch", async (_input: unknown, init?: RequestInit) => {
      seen.push(new Headers(init?.headers));
      return Response.json({ url: "https://polar.sh/checkout/x" });
    });

    const polar = createPolar({ accessToken: "polar_oat_test" });
    await polar.checkouts.create({ products: ["p"] });

    expect(seen).toHaveLength(1);
    expect(seen[0].get("Polar-Version")).toBe(POLAR_API_VERSION);
    expect(seen[0].get("Authorization")).toBe("Bearer polar_oat_test");
  });

  // Account deletion tells "already gone on Polar's side" from every other
  // failure by this class, and only the first lets a deletion go on.
  it("reports a customer Polar doesn't have as ResourceNotFound", async () => {
    const seen: { method?: string; url: string }[] = [];
    vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
      seen.push({ method: init?.method, url: input });
      return Response.json(
        { error: "ResourceNotFound", detail: "Not found" },
        { status: 404 }
      );
    });

    const polar = createPolar({ accessToken: "polar_oat_test" });
    await expect(
      polar.customers.delete("cus_1", { anonymize: true })
    ).rejects.toBeInstanceOf(errors.ResourceNotFound);
    expect(seen).toEqual([
      {
        method: "DELETE",
        url: "https://api.polar.sh/v1/customers/cus_1?anonymize=true",
      },
    ]);
  });

  it("keeps the access token out of the errors it throws", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ error: "Unauthorized" }, { status: 401 })
    );

    const polar = createPolar({ accessToken: "polar_oat_test" });
    const failure = await polar.checkouts
      .create({ products: ["p"] })
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect(String((failure as Error).message)).not.toContain("polar_oat_test");
    expect(JSON.stringify(failure)).not.toContain("polar_oat_test");
  });
});

describe("webhooks.validateEvent", () => {
  // The production endpoint predates Polar's 2026-09-08 change to how new
  // secrets sign: its signatures are keyed on the secret's UTF-8 bytes,
  // not on a base64-decoded whsec_ value. The 0.x SDK verified them that
  // way, and this holds 1.x to doing the same.
  const secret = "polar_whs_a1B2c3D4e5F6g7H8";
  const body = JSON.stringify({
    type: "customer.state_changed",
    timestamp: "2026-12-07T15:00:00Z",
    api_version: POLAR_API_VERSION,
    data: { id: "cus_1", external_id: "user_1", active_subscriptions: [] },
  });

  function signed(key: string | Buffer, at = Date.now()) {
    const id = "msg_1";
    const timestamp = String(Math.floor(at / 1000));
    const signature = createHmac("sha256", key)
      .update(`${id}.${timestamp}.${body}`)
      .digest("base64");
    return {
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": `v1,${signature}`,
    };
  }

  it("accepts an event signed with the secret's UTF-8 bytes", async () => {
    const event = await webhooks.validateEvent(body, signed(secret), secret);
    expect(event.type).toBe("customer.state_changed");
    expect(event.data).toMatchObject({ external_id: "user_1" });
  });

  it("refuses a signature made with another secret", async () => {
    await expect(
      webhooks.validateEvent(body, signed("polar_whs_other"), secret)
    ).rejects.toBeInstanceOf(webhooks.PolarWebhookVerificationError);
  });

  it("refuses a body that was changed after signing", async () => {
    await expect(
      webhooks.validateEvent(body.replace("user_1", "user_2"), signed(secret), secret)
    ).rejects.toBeInstanceOf(webhooks.PolarWebhookVerificationError);
  });

  it("refuses a delivery replayed after five minutes", async () => {
    const stale = signed(secret, Date.now() - 6 * 60 * 1000);
    await expect(
      webhooks.validateEvent(body, stale, secret)
    ).rejects.toBeInstanceOf(webhooks.PolarWebhookVerificationError);
  });
});
