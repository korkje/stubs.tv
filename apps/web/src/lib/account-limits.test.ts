import { describe, expect, it, vi } from "vitest";
import { mayCallProvider } from "./account-limits";
import type { RateLimiter } from "./auth/rate-limit";

/** A limiter that allows `allow` calls per key. */
function counter(allow: number): RateLimiter {
  const spent = new Map<string, number>();
  return {
    async limit({ key }) {
      spent.set(key, (spent.get(key) ?? 0) + 1);
      return { success: spent.get(key)! <= allow };
    },
  };
}

describe("mayCallProvider", () => {
  it("refuses an account that has used up its calls, and only that one", async () => {
    const limiter = counter(2);
    expect(await mayCallProvider("search", "a", limiter)).toBe(true);
    expect(await mayCallProvider("search", "a", limiter)).toBe(true);
    expect(await mayCallProvider("search", "a", limiter)).toBe(false);
    expect(await mayCallProvider("search", "b", limiter)).toBe(true);
  });

  it("counts searches and titles apart", async () => {
    const limiter = counter(1);
    expect(await mayCallProvider("search", "a", limiter)).toBe(true);
    expect(await mayCallProvider("title", "a", limiter)).toBe(true);
    expect(await mayCallProvider("title", async () => "a", limiter)).toBe(false);
  });

  it("allows everything without a limiter, and doesn't look the user up", async () => {
    const lookup = vi.fn(async () => "a");
    expect(await mayCallProvider("title", lookup, null)).toBe(true);
    // Outside a Worker the default is no limiter.
    expect(await mayCallProvider("title", lookup)).toBe(true);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("refuses when nobody is signed in", async () => {
    expect(await mayCallProvider("title", async () => null, counter(1))).toBe(
      false
    );
  });

  it("allows the call when the limiter itself fails", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken: RateLimiter = {
      limit: () => Promise.reject(new Error("down")),
    };
    expect(await mayCallProvider("search", "a", broken)).toBe(true);
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
  });
});
