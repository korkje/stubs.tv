import { Polar } from "@polar-sh/sdk";
import { describe, expect, it } from "vitest";
import { POLAR_API_VERSION, versionedHttpClient } from "./api-version";

/** A Polar client whose requests land in `seen` instead of on the network. */
function polarCapturing(seen: Request[]) {
  return new Polar({
    accessToken: "polar_oat_test",
    server: "sandbox",
    httpClient: versionedHttpClient(async (input, init) => {
      seen.push(new Request(input, init));
      return Response.json({ detail: "unauthorized" }, { status: 401 });
    }),
  });
}

describe("versionedHttpClient", () => {
  it("names the pinned API version on a write", async () => {
    const seen: Request[] = [];
    await expect(
      polarCapturing(seen).checkouts.create({ products: ["p"] })
    ).rejects.toThrow();

    expect(seen).toHaveLength(1);
    expect(seen[0].headers.get("Polar-Version")).toBe(POLAR_API_VERSION);
  });

  it("names it on a read too", async () => {
    const seen: Request[] = [];
    await expect(
      polarCapturing(seen).orders.list({ customerId: "c", limit: 1 })
    ).rejects.toThrow();

    expect(seen).toHaveLength(1);
    expect(seen[0].headers.get("Polar-Version")).toBe(POLAR_API_VERSION);
  });

  it("leaves the SDK's own headers alone", async () => {
    const seen: Request[] = [];
    await expect(
      polarCapturing(seen).checkouts.create({ products: ["p"] })
    ).rejects.toThrow();

    expect(seen[0].headers.get("Authorization")).toBe("Bearer polar_oat_test");
  });
});
