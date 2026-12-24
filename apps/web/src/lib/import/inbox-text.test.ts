import { describe, expect, it, vi } from "vitest";

// The alias only resolves in the app.
vi.mock("@/lib/format", () => ({ formatDate: (d: string) => d }));

import { count, list, seasonsText, sentName, withoutName } from "./inbox-text";

describe("inbox words", () => {
  it("counts", () => {
    expect([count(1, "movie"), count(1200, "movie")]).toEqual([
      "1 movie",
      "1,200 movies",
    ]);
    expect([list(["a"]), list(["a", "b"]), list(["a", "b", "c"])]).toEqual([
      "a",
      "a and b",
      "a, b and c",
    ]);
  });

  it("names seasons, in ranges, specials last", () => {
    expect(
      [[2], [1, 2, 3], [5, 1, 2], [0], [0, 1, 3]].map(seasonsText)
    ).toEqual([
      "season 2",
      "seasons 1–3",
      "seasons 1–2 and 5",
      "specials",
      "seasons 1 and 3 and specials",
    ]);
  });

  it("splits a show's name from its lines", () => {
    const title = "Harbour Lights: Season 1: Salt";
    expect(sentName({ title, lines: 3 })).toBe("Harbour Lights");
    expect(sentName({ title, lines: 1 })).toBe(title);
    expect(withoutName(title, false)).toBe("Season 1: Salt");
    expect(withoutName("Paper Moonrise", false)).toBe("Paper Moonrise");
  });
});
