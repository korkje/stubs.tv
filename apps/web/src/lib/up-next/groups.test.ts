import { describe, expect, it } from "vitest";
import type { UpNextEpisode } from "./actions";
import { groupDrops, takeCards } from "./groups";

let id = 0;
const episode = (
  series: number,
  season: number,
  aired: string
): UpNextEpisode => ({
  episode_id: ++id,
  series_id: series,
  series_name: `Show ${series}`,
  poster_url: null,
  season_number: season,
  episode_number: id,
  episode_name: null,
  overview: null,
  aired,
  runtime_min: 40,
  watched: false,
});
const drop = (count: number, series: number, season: number, aired: string) =>
  Array.from({ length: count }, () => episode(series, season, aired));

describe("groupDrops", () => {
  it("joins neighbours of one season on one day", () => {
    const rows = [...drop(8, 1, 4, "2026-10-15"), episode(1, 4, "2026-10-22")];
    expect(groupDrops(rows).map((group) => group.length)).toEqual([8, 1]);
  });

  it("keeps shows and seasons apart, and never reorders", () => {
    const rows = [
      episode(1, 1, "2026-01-01"),
      episode(2, 1, "2026-01-01"),
      episode(1, 1, "2026-01-01"),
      episode(1, 2, "2026-01-01"),
    ];
    expect(groupDrops(rows).map((group) => group.length)).toEqual([1, 1, 1, 1]);
    expect(groupDrops(rows).flat()).toEqual(rows);
  });
});

describe("takeCards", () => {
  const rows = [
    episode(1, 1, "2026-01-01"),
    ...drop(8, 2, 1, "2026-01-02"),
    episode(3, 1, "2026-01-03"),
  ];

  it("returns whole cards", () => {
    expect(takeCards(rows, 2, false)).toEqual({
      episodes: rows.slice(0, 9),
      hasMore: true,
    });
  });

  it("asks for more when the last card may go on", () => {
    expect(takeCards(rows.slice(0, 5), 2, false)).toBeNull();
    // Ends exactly at the drop's last episode: nothing yet says it is the last.
    expect(takeCards(rows.slice(0, 9), 2, false)).toBeNull();
  });

  it("returns what there is when there is no more", () => {
    expect(takeCards(rows, 5, true)).toEqual({
      episodes: rows,
      hasMore: false,
    });
    expect(takeCards(rows, 3, true)).toEqual({
      episodes: rows,
      hasMore: false,
    });
    expect(takeCards([], 5, true)).toEqual({ episodes: [], hasMore: false });
  });
});
