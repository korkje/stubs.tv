import { describe, expect, it, vi } from "vitest";
import { createTitleSource, OutOfTime } from "./title-source";

const show = (providerId: string, originalLanguage: string) => ({
  providerId,
  name: "Harbour Lights",
  originalName: null,
  originalLanguage,
  year: 2020,
  names: [],
  aliases: [],
});

function provider() {
  return {
    findTitles: vi.fn(async () => [show("1", "eng"), show("2", "nor")]),
    getEpisodeNames: vi.fn(async () => [
      { seasonNumber: 1, number: 2, aired: null, names: ["Salt"] },
    ]),
  };
}

describe("createTitleSource", () => {
  it("asks once for the same thing", async () => {
    const from = provider();
    const source = createTitleSource(from, [], () => 1000);
    await Promise.all([
      source.findShows("Harbour Lights"),
      source.findShows("harbour lights"),
    ]);
    await source.findMovies("Harbour Lights");
    expect(from.findTitles).toHaveBeenCalledTimes(2);
    expect(source.calls()).toBe(2);
  });

  it("asks for episodes in the languages that can matter", async () => {
    const from = provider();
    const source = createTitleSource(from, ["nor"], () => 1000);
    await source.findShows("Harbour Lights");
    expect(await source.getEpisodes("1")).toEqual([
      { season: 1, number: 2, aired: null, names: ["Salt"] },
    ]);
    await source.getEpisodes("2");
    expect(from.getEpisodeNames.mock.calls).toEqual([
      ["1", ["eng", "nor"]],
      ["2", ["eng", null]],
    ]);
  });

  it("tries again after a failure", async () => {
    const from = provider();
    from.findTitles.mockRejectedValueOnce(new Error("down"));
    const source = createTitleSource(from, [], () => 1000);
    await expect(source.findShows("Harbour Lights")).rejects.toThrow("down");
    expect(await source.findShows("Harbour Lights")).toHaveLength(2);
  });

  it("stops when the run has no time left", async () => {
    const source = createTitleSource(provider(), [], () => 0);
    await expect(source.findShows("Harbour Lights")).rejects.toThrow(OutOfTime);
  });
});
