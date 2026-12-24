import { expect, it } from "vitest";
import { importGuide } from "./guide";
import { readHistoryFile } from "./history-file";

const guide = importGuide("https://stubs.tv");
const example = /~~~csv\n([\s\S]+?)~~~/.exec(guide)![1];

it("shows an example that is read in full", () => {
  const file = readHistoryFile(example);
  expect(file.skipped).toEqual([]);
  expect(file.ignored).toEqual([]);
  expect(file.rows).toHaveLength(3);
  expect(file.rows[2].title).toBe("Good Night, and Good Luck.");
  expect(file.rows[1]).toMatchObject({
    type: "episode",
    season: 1,
    episode: 2,
  });
});

it("explains every column of it", () => {
  const table = guide.slice(guide.indexOf("| Column |"));
  for (const column of example.split("\n")[0].split(","))
    expect(table).toMatch(new RegExp(`^\\|.*\\b${column}\\b.*\\|.+\\|$`, "m"));
});
