import { afterEach, describe, expect, it, vi } from "vitest";
import { grantsLifetime, ownsLifetimePass } from "./lifetime";
import { createPolar, type Polar } from "./polar-sdk";

type Order = Parameters<typeof grantsLifetime>[0];

const lifetime = (status: string): Order => ({
  status,
  product: { metadata: { lifetime: true } },
});
const monthly = (status: string): Order => ({
  status,
  product: { metadata: {} },
});

/**
 * The real SDK client, with Polar's API stubbed to serve the given pages
 * of orders. The paging is the SDK's own, so the stub answers each page
 * request as the API would; `seen` collects the query of every request.
 */
function polarWith(pages: Order[][], seen: Record<string, string>[] = []) {
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : input);
    seen.push({ path: url.pathname, ...Object.fromEntries(url.searchParams) });
    const page = Number(url.searchParams.get("page"));
    return Response.json({
      items: pages[page - 1] ?? [],
      pagination: { total_count: pages.flat().length, max_page: pages.length },
    });
  });
  return createPolar({ accessToken: "polar_oat_test", environment: "sandbox" });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("grantsLifetime", () => {
  it("counts paid and partly refunded lifetime orders", () => {
    expect(grantsLifetime(lifetime("paid"))).toBe(true);
    expect(grantsLifetime(lifetime("partially_refunded"))).toBe(true);
  });

  it("ignores refunded, unpaid and non-lifetime orders", () => {
    expect(grantsLifetime(lifetime("refunded"))).toBe(false);
    expect(grantsLifetime(lifetime("pending"))).toBe(false);
    expect(grantsLifetime(monthly("paid"))).toBe(false);
    expect(grantsLifetime({ status: "paid", product: null })).toBe(false);
    // Metadata must be the boolean, as order.paid requires.
    expect(
      grantsLifetime({ status: "paid", product: { metadata: { lifetime: "true" } } })
    ).toBe(false);
  });
});

describe("ownsLifetimePass", () => {
  it("keeps the pass while a second lifetime order stands", async () => {
    const seen: Record<string, string>[] = [];
    const polar = polarWith([[lifetime("refunded"), lifetime("paid")]], seen);
    await expect(ownsLifetimePass(polar, "cus_1")).resolves.toBe(true);
    expect(seen).toEqual([
      expect.objectContaining({
        path: "/v1/orders/",
        customer_id: "cus_1",
        limit: "100",
        page: "1",
      }),
    ]);
  });

  it("drops it once every lifetime order is refunded", async () => {
    const polar = polarWith([[lifetime("refunded"), monthly("paid")]]);
    await expect(ownsLifetimePass(polar, "cus_1")).resolves.toBe(false);
  });

  it("looks past the first page", async () => {
    const seen: Record<string, string>[] = [];
    const polar = polarWith(
      [[monthly("paid")], [lifetime("partially_refunded")]],
      seen
    );
    await expect(ownsLifetimePass(polar, "cus_1")).resolves.toBe(true);
    expect(seen.map((query) => query.page)).toEqual(["1", "2"]);
  });

  it("stops at the last page", async () => {
    const seen: Record<string, string>[] = [];
    const polar = polarWith([[monthly("paid")], [lifetime("refunded")]], seen);
    await expect(ownsLifetimePass(polar, "cus_1")).resolves.toBe(false);
    expect(seen).toHaveLength(2);
  });

  it("reports a failed lookup without the SDK's error object", async () => {
    const failure = Object.assign(new Error("Unauthorized"), {
      rawRequest: { headers: { Authorization: "Bearer polar_oat_secret" } },
    });
    const polar = {
      orders: {
        iterList: async function* () {
          throw failure;
        },
      },
    } as unknown as Pick<Polar, "orders">;
    const lookup = ownsLifetimePass(polar, "cus_1");
    await expect(lookup).rejects.toThrow("Polar order lookup failed: Unauthorized");
    await lookup.catch((error: Error) => {
      expect(error).not.toBe(failure);
      expect(JSON.stringify(error)).not.toContain("polar_oat_secret");
    });
  });
});
