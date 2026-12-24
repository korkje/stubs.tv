import { describe, expect, it } from "vitest";
import { choose, findEpisodes, firstChoices, type Choices } from "./episodes";
import type { ShowEpisode, ShowLine } from "./types";

const line = (
  id: number,
  season: number | null = null,
  episode: string | null = null,
  title = `Line ${id}`
): ShowLine => ({ id, title, watchedOn: null, season, episode });

const season = (n: number, count: number, taken: number[] = []) =>
  Array.from({ length: count }, (_, i): ShowEpisode => ({
    key: `${n}-${i + 1}`,
    season: n,
    number: i + 1,
    name: null,
    taken: taken.includes(i + 1),
  }));

const keys = (choices: Choices) =>
  Object.values(choices).map(({ episode }) => episode);

describe("choose", () => {
  it("lets the open lines after it follow, to the end of the season", () => {
    const lines = [line(1), line(2), line(3), line(4)];
    const episodes = [...season(1, 3), ...season(2, 3)];
    const choices = choose(firstChoices(lines), lines, episodes, 1, "1-1");
    expect(keys(choices)).toEqual(["1-1", "1-2", "1-3", null]);
  });

  it("moves those along when the line is changed", () => {
    const lines = [line(1), line(2), line(3)];
    const episodes = season(1, 8);
    const first = choose(firstChoices(lines), lines, episodes, 1, "1-1");
    const moved = choose(first, lines, episodes, 1, "1-4");
    expect(keys(moved)).toEqual(["1-4", "1-5", "1-6"]);
    expect(keys(choose(moved, lines, episodes, 1, null))).toEqual([
      null,
      null,
      null,
    ]);
  });

  it("stops at a break: a documentary now and then is in no order", () => {
    const lines = [line(1), line(2), line(3)].map((l, i) => ({
      ...l,
      watchedOn: ["2024-01-01", "2024-01-15", "2024-01-30"][i],
    }));
    expect(
      keys(choose(firstChoices(lines), lines, season(1, 8), 1, "1-1"))
    ).toEqual(["1-1", "1-2", null]);
  });

  it("leaves what was chosen or known alone", () => {
    const lines = [line(1), line(2), line(3, null, "1-7"), line(4)];
    const episodes = season(1, 8);
    const choices = choose(firstChoices(lines), lines, episodes, 1, "1-1");
    expect(keys(choices)).toEqual(["1-1", "1-2", "1-7", null]);
  });

  it("stops at a line of another season, and passes over a taken episode", () => {
    const lines = [line(1, 3), line(2, 3), line(3, 9)];
    expect(
      keys(choose(firstChoices(lines), lines, season(3, 9), 1, "3-4"))
    ).toEqual(["3-4", "3-5", null]);
    expect(
      keys(choose(firstChoices(lines), lines, season(3, 9, [5]), 1, "3-4"))
    ).toEqual(["3-4", "3-6", null]);
  });

  it("stops where the season ends, also when its last one is taken", () => {
    const lines = [line(1), line(2)];
    const episodes = [...season(1, 3, [3]), ...season(2, 3)];
    expect(
      keys(choose(firstChoices(lines), lines, episodes, 1, "1-2"))
    ).toEqual(["1-2", null]);
  });

  it("takes the same line twice in a row for the same episode", () => {
    const lines = [
      line(1, null, null, "Salt"),
      line(2, null, null, "Salt"),
      line(3, null, null, "Lamp"),
    ];
    expect(
      keys(choose(firstChoices(lines), lines, season(1, 8), 1, "1-1"))
    ).toEqual(["1-1", "1-1", "1-2"]);
  });
});

describe("findEpisodes", () => {
  const episodes = [...season(1, 12), ...season(2, 3)].map((episode) => ({
    ...episode,
    name: episode.key === "2-1" ? "The Keeper’s Été" : "Salt",
  }));
  const find = (query: string) =>
    findEpisodes(episodes, query).map(({ key }) => key);

  it("goes by name, without accents, and by number", () => {
    expect(find("ete keepers")).toEqual(["2-1"]);
    expect(find("s1e2")).toEqual(["1-2"]);
    expect(find("S2 E3")).toEqual(["2-3"]);
    expect(find("e1")).toEqual(["1-1", "2-1"]);
    expect(find(" ")).toHaveLength(15);
    expect(find("lamp")).toEqual([]);
  });
});
