import { describe, expect, it } from "vitest";
import { decodeFile, readHistoryFile } from "./history-file";
import { checkRows } from "./rows";

const NOW = Date.parse("2026-12-24T12:00Z");
const read = (text: string, dayFirst: boolean | null = null) =>
  readHistoryFile(text, dayFirst, NOW);
const days = (text: string, dayFirst?: boolean) =>
  read(text, dayFirst).rows.map((row) => row.watchedOn);

describe("Netflix's file", () => {
  it("reads films, episodes and lines without a show", () => {
    const file = read(
      'Title,Date\n"Harbour Lights: Season 1: The Lamp","12/15/26"\n"Paper Moonrise","12/3/26"\n" : Episode 23","1/2/20"\n'
    );
    expect(file.format).toBe("netflix");
    expect(file.rows.map((row) => [row.type, row.watchedOn])).toEqual([
      [null, "2026-12-15"],
      ["movie", "2026-12-03"],
      [null, "2020-01-02"],
    ]);
    expect(file.nameless).toBe(1);
    expect(file.question).toBeNull();
  });

  it("leaves out a line without a title, and says which", () => {
    const file = read('Title,Date\n"","12/15/26"\nPaper Moonrise,12/3/26');
    expect(file.rows).toHaveLength(1);
    expect(file.skipped).toEqual([{ line: 2, reason: "title" }]);
  });

  it("refuses the export of a whole account", () => {
    expect(() =>
      read("Profile Name,Start Time,Title\nA,2026-01-01,Paper Moonrise")
    ).toThrow("every profile");
  });
});

describe("a list", () => {
  it("reads every column, in any order", () => {
    const file = read(
      "watched_on,title,Type,season,episode,Episode title,year,Rating\n2026-02-03,Harbour Lights,episode,1,2.0,The Lamp,2019,5\n,Paper Moonrise,film,,,,,\n"
    );
    expect(file.format).toBe("list");
    expect(file.rows).toEqual([
      {
        title: "Harbour Lights",
        type: "episode",
        season: 1,
        episode: 2,
        episodeTitle: "The Lamp",
        year: 2019,
        watchedOn: "2026-02-03",
      },
      {
        title: "Paper Moonrise",
        type: "movie",
        season: null,
        episode: null,
        episodeTitle: null,
        year: null,
        watchedOn: null,
      },
    ]);
    expect(file.ignored).toEqual(["Rating"]);
    // What it lets through, the server takes.
    expect(checkRows(file.rows)).toEqual(file.rows);
  });

  it("takes the separators spreadsheets use, and skips empty lines", () => {
    expect(days("title;watched_on\nPaper Moonrise;03.12.2026\n;\n")).toEqual([
      "2026-12-03",
    ]);
    expect(days("title\twatched_on\nPaper Moonrise\t2026-12-03")).toEqual([
      "2026-12-03",
    ]);
  });

  it("reports what it can't read instead of guessing", () => {
    const file = read(
      "title,season,watched_on\nA,1,2026-01-01\nB, with a comma,1,2026-01-01\nC,first,2026-01-01\nD,1,last week\nE,1,2027-05-01\nF,1,2026-02-31"
    );
    expect(file.rows.map((row) => row.title)).toEqual(["A"]);
    expect(file.skipped).toEqual([
      { line: 3, reason: "cells" },
      { line: 4, reason: "number" },
      { line: 5, reason: "date" },
      { line: 6, reason: "date" },
      { line: 7, reason: "date" },
    ]);
  });

  it("explains a file it can't use", () => {
    expect(() => read("Paper Moonrise\nHarbour Lights")).toThrow("“title”");
    expect(() => read("title\n")).toThrow("nothing in this file");
    expect(() => read('title\nA\n"B\nC\nD')).toThrow("line 3");
    expect(() => read(`title\n${"A\n".repeat(20_001)}`)).toThrow("20,001");
  });
});

describe("the order of dates", () => {
  const file = (...dates: string[]) =>
    ["title,date", ...dates.map((date) => `A,${date}`)].join("\n");

  it("is settled by one date that reads one way", () => {
    expect(days(file("3/4/26", "3/15/26"))).toEqual([
      "2026-03-04",
      "2026-03-15",
    ]);
    expect(days(file("3/4/26", "15/3/26"))).toEqual([
      "2026-04-03",
      "2026-03-15",
    ]);
  });

  it("is settled by a date that would be in the future", () => {
    expect(days(file("11/12/2026", "12/1/2026"))).toEqual([
      "2026-11-12",
      "2026-12-01",
    ]);
  });

  it("is asked when nothing settles it, and the answer is used", () => {
    expect(read(file("5/5/26", "3/4/26")).question).toEqual({
      written: "3/4/26",
      dayFirst: "2026-04-03",
      monthFirst: "2026-03-04",
    });
    expect(days(file("3/4/26"), true)).toEqual(["2026-04-03"]);
    expect(days(file("3/4/26"), false)).toEqual(["2026-03-04"]);
  });

  it("is asked when the dates disagree", () => {
    const mixed = file("3/4/26", "3/15/26", "15/3/26");
    expect(read(mixed).question).not.toBeNull();
    expect(read(mixed, true).skipped).toEqual([{ line: 3, reason: "date" }]);
  });
});

describe("decodeFile", () => {
  it("reads what spreadsheets save", () => {
    const text = "title\nBlåbær";
    const latin = Uint8Array.from(text, (c) => c.charCodeAt(0));
    const wide = new Uint8Array(2 + text.length * 2);
    wide.set([0xff, 0xfe]);
    [...text].forEach((c, i) => (wide[2 + i * 2] = c.charCodeAt(0)));
    for (const bytes of [new TextEncoder().encode(text), latin, wide])
      expect(decodeFile(bytes)).toBe(text);
  });

  it("explains an Excel file", () => {
    expect(() => decodeFile(Uint8Array.of(0x50, 0x4b, 3, 4))).toThrow("CSV");
  });
});
