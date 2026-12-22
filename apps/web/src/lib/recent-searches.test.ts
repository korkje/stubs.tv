import { describe, expect, it } from "vitest";
import { parseRecentSearches, withSearch } from "./recent-searches";

describe("recent searches", () => {
  it("puts the newest first and keeps one of each", () => {
    expect(withSearch(["dune", "Severance"], "severance")).toEqual([
      "severance",
      "dune",
    ]);
  });

  it("keeps eight", () => {
    const list = Array.from({ length: 8 }, (_, i) => `q${i}`);
    expect(withSearch(list, "new")).toEqual(["new", ...list.slice(0, 7)]);
  });

  it("reads anything unexpected as nothing", () => {
    for (const raw of ["", "{", "{}", "null", "[1]"])
      expect(parseRecentSearches(raw)).toEqual([]);
  });
});
