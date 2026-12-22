import { describe, expect, it } from "vitest";
import { isSearchable } from "./types";

describe("isSearchable", () => {
  it("waits for two letters, but not for two characters that are words", () => {
    expect(["", "d", "é"].map(isSearchable)).toEqual([false, false, false]);
    expect(["du", "24", "龍"].map(isSearchable)).toEqual([true, true, true]);
  });
});
