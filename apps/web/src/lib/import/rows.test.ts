import { describe, expect, it } from "vitest";
import { MAX_ROWS } from "./limits";
import { checkRows, queueRows } from "./rows";

const queue = (rows: unknown[], source = "Service", user = "a") =>
  queueRows(checkRows(rows), source, user);

describe("checkRows", () => {
  it("needs only a title", () => {
    expect(checkRows([{ title: " Harbour Lights " }])).toEqual([
      {
        title: "Harbour Lights",
        type: null,
        season: null,
        episode: null,
        episodeTitle: null,
        year: null,
        watchedOn: null,
      },
    ]);
  });

  it("refuses what our own client would never send", () => {
    for (const row of [
      {},
      { title: "" },
      { title: "x".repeat(501) },
      { title: "x", watchedOn: "2024-02-31" },
      { title: "x", watchedOn: "12/15/26" },
      { title: "x", season: 1.5 },
      { title: "x", type: "song" },
    ])
      expect(() => checkRows([row])).toThrow();
    expect(() => checkRows([])).toThrow();
    expect(() => checkRows(Array(MAX_ROWS + 1).fill({ title: "x" }))).toThrow();
  });
});

describe("queueRows", () => {
  it("keeps one of the same title on the same day", () => {
    const row = { title: "Harbour Lights: Salt", watchedOn: "2024-01-01" };
    const other = { ...row, watchedOn: "2024-01-02" };
    expect(queue([row, row, other])).toHaveLength(2);
  });

  it("recognises a row again, but not another user's or service's", () => {
    const row = { title: "Harbour Lights: Salt", watchedOn: "2024-01-01" };
    const [first] = queue([row]);
    const more = queue([{ title: "Paper Moonrise" }, row], "SERVICE");
    expect(more.map((r) => r.fingerprint)).toContain(first.fingerprint);
    expect(queue([row], "Other")[0].fingerprint).not.toBe(first.fingerprint);
    expect(queue([row], "Service", "b")[0].fingerprint).not.toBe(
      first.fingerprint
    );
  });

  it("leaves rows without a name to the user, all of them", () => {
    const row = { title: " : Episode 1", watchedOn: "2024-01-01" };
    const queued = queue([row, row, { title: "Paper Moonrise" }]);
    expect(queued.map((r) => [r.group_no, r.status, r.match])).toEqual([
      [0, "pending", null],
      [1, "waiting", "nameless"],
      [1, "waiting", "nameless"],
    ]);
    expect(new Set(queued.map((r) => r.fingerprint)).size).toBe(3);
  });

  it("splits a very long show", () => {
    const rows = Array.from({ length: 501 }, (_, i) => ({
      title: `Harbour Lights: Season 1: Episode ${i + 1}`,
    }));
    expect(new Set(queue(rows).map((r) => r.group_no)).size).toBe(2);
  });
});
