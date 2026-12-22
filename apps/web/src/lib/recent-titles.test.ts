import { describe, expect, it } from "vitest";
import {
  parseRecentTitles,
  withTitle,
  type RecentTitle,
} from "./recent-titles";

const title = (id: number, name = `Title ${id}`): RecentTitle => ({
  kind: "series",
  href: `/app/series/${id}`,
  name,
  posterUrl: null,
  year: 2022,
});

describe("recent titles", () => {
  it("puts the newest first and keeps one of each, as last seen", () => {
    expect(withTitle([title(1), title(2, "Old name")], title(2))).toEqual([
      title(2),
      title(1),
    ]);
  });

  it("keeps eight", () => {
    const list = Array.from({ length: 8 }, (_, i) => title(i));
    expect(withTitle(list, title(9))).toEqual([title(9), ...list.slice(0, 7)]);
  });

  it("keeps only what the list shows", () => {
    const hit = { ...title(1), id: 1, overview: "Long", marked: true };
    expect(withTitle([], hit)).toEqual([title(1)]);
  });

  it("reads back what it wrote, and anything unexpected as nothing", () => {
    expect(parseRecentTitles(JSON.stringify([title(1)]))).toEqual([title(1)]);
    const elsewhere = JSON.stringify([
      { ...title(1), href: "https://example.com" },
    ]);
    for (const raw of ["", "{", "{}", "null", "[1]", '["dune"]', elsewhere])
      expect(parseRecentTitles(raw)).toEqual([]);
  });
});
