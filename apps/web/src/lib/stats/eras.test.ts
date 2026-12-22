import { describe, expect, it } from "vitest";
import { eraHref, eraLabel, parseEra } from "./eras";

describe("era selection", () => {
  it.each([
    { genre: null, decade: null },
    { genre: "Science Fiction", decade: 1980 },
    { genre: "", decade: 2010 },
    { genre: "Drama", decade: null },
    { genre: null, decade: 1960 },
  ])("survives the URL: %o", (selection) => {
    const url = new URL(eraHref(selection), "https://example.test");
    expect(parseEra(Object.fromEntries(url.searchParams))).toEqual(selection);
  });

  it("ignores what is not a decade", () => {
    for (const decade of ["1985", "80", "x", "-1980", ["1980", "1990"]])
      expect(parseEra({ decade }).decade).toBeNull();
  });

  it("names a selection", () => {
    expect(eraLabel({ genre: "Drama", decade: 2010 })).toBe("Drama, 2010s");
    expect(eraLabel({ genre: "", decade: null })).toBe("No genre");
  });
});
