import { describe, expect, it } from "vitest";
import { nextAiredBySeason, seasonState } from "./season-status";

const season = (season_number: number, aired_count: number) => ({
  season_number,
  aired_count,
});
const state = (
  number: number,
  seasons: ReturnType<typeof season>[],
  nextAired?: string,
  ended = false
) =>
  seasonState(seasons.find((row) => row.season_number === number)!, {
    nextAired,
    seasons,
    ended,
  });

describe("season state", () => {
  it("is airing only with episodes out and a date to come", () => {
    expect(state(6, [season(6, 5)], "2026-12-29")).toBe("airing");
    // Episodes without a date do not make a season unfinished.
    expect(state(1, [season(1, 4)])).toBeNull();
  });

  it("is upcoming before its first episode, dated or not", () => {
    expect(state(1, [season(1, 0)], "2026-12-25")).toBe("upcoming");
    expect(state(4, [season(3, 10), season(4, 0)])).toBe("upcoming");
  });

  it("does not wait for undated seasons that were passed or cancelled", () => {
    expect(state(2, [season(2, 0), season(3, 8)])).toBeNull();
    expect(state(5, [season(4, 10), season(5, 0)], undefined, true)).toBeNull();
  });

  it("leaves specials alone", () => {
    expect(state(0, [season(0, 1)], "2026-12-28")).toBeNull();
  });
});

it("takes the first date in each season", () => {
  expect(
    nextAiredBySeason([
      { season_number: 1, aired: "2026-12-25" },
      { season_number: 0, aired: "2026-12-28" },
      { season_number: 1, aired: "2027-01-01" },
    ])
  ).toEqual(
    new Map([
      [1, "2026-12-25"],
      [0, "2026-12-28"],
    ])
  );
});
