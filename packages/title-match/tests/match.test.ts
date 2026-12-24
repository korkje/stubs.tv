import { describe, expect, it } from "vitest";
import {
  assignRun,
  groupRows,
  languagesOf,
  matchGroup,
  runLengths,
} from "../src/index";
import type { Episode, HistoryRow, Title, TitleSource } from "../src/index";

// Every show, film and viewer here is made up.

let nextId = 0;
const row = (
  title: string,
  watchedOn: string | null = "2024-06-01",
  more: Partial<HistoryRow> = {}
): HistoryRow => ({
  id: nextId++,
  title,
  type: null,
  season: null,
  episode: null,
  episodeTitle: null,
  year: null,
  watchedOn,
  ...more,
});

const title = (id: string, name: string, more: Partial<Title> = {}): Title => ({
  id,
  name,
  originalName: null,
  year: 2020,
  names: [],
  aliases: [],
  ...more,
});

const season = (
  number: number,
  names: (string | string[])[],
  aired: string | null = "2020-01-01"
): Episode[] =>
  names.map((name, i) => ({
    season: number,
    number: i + 1,
    aired,
    names: [name].flat(),
  }));
const numbered = (number: number, count: number) =>
  season(
    number,
    Array.from({ length: count }, (_, i) => `Episode ${i + 1}`)
  );

function source(
  shows: { title: Title; episodes: Episode[] }[],
  movies: Title[] = []
): TitleSource {
  return {
    findShows: async () => shows.map((show) => show.title),
    findMovies: async () => movies,
    getEpisodes: async (id) =>
      shows.find((show) => show.title.id === id)?.episodes ?? [],
  };
}

async function match(rows: HistoryRow[], from: TitleSource) {
  const byRow = new Map(
    (await matchGroup(rows, from)).map((result) => [result.row, result])
  );
  expect(byRow.size).toBe(rows.length);
  return rows.map((r) => {
    const m = byRow.get(r)!;
    if (m.kind === "episode")
      return `${m.sure ? "sure" : "check"} ${m.show.id} ${m.season}x${m.number} ${m.why}`;
    if (m.kind === "movie")
      return `${m.sure ? "sure" : "check"} ${m.candidates.map((c) => c.id).join(",")}`;
    return m.kind === "not-found" ? `not found ${m.show?.id ?? "-"}` : m.kind;
  });
}

const harbour = {
  title: title("harbour", "Harbour Lights"),
  episodes: [
    ...season(1, ["Low Tide", "The Lamp", "Fog, Part 1", "Fog, Part 2"]),
    ...season(2, ["Salt", "Rope", "Anchor"], "2022-01-01"),
  ],
};

describe("episodes", () => {
  it("finds them by title, whatever the season is called", async () => {
    expect(
      await match(
        [
          row("Harbour Lights: Season 1: Low Tide"),
          row("Harbour Lights: Sesong 2: ROPE"),
          row("Harbour Lights: Lamp"),
          row("Harbour Lights: Season 1: Fog: Del 2"),
        ],
        source([harbour])
      )
    ).toEqual([
      "sure harbour 1x1 title",
      "sure harbour 2x2 title",
      "sure harbour 1x2 title",
      "sure harbour 1x4 title",
    ]);
  });

  it("finds them by number, and only with a season when there are several", async () => {
    const one = { title: title("one", "One Winter"), episodes: numbered(1, 6) };
    expect(await match([row("One Winter: Episode 3")], source([one]))).toEqual([
      "sure one 1x3 number",
    ]);
    expect(
      await match(
        [
          row("Harbour Lights: Episode 3"),
          row("Harbour Lights: Season 2: Episode 3"),
        ],
        source([harbour])
      )
    ).toEqual(["not found harbour", "sure harbour 2x3 number"]);
  });

  it("reads numbers that count from the start of the show", async () => {
    expect(
      await match(
        [row("Harbour Lights: Season 2: Chapter 5")],
        source([harbour])
      )
    ).toEqual(["sure harbour 2x1 number"]);
  });

  it("takes rows that already say season and number", async () => {
    expect(
      await match(
        [
          row("Harbour Lights", "2024-06-01", {
            type: "episode",
            season: 2,
            episode: 1,
          }),
        ],
        source([harbour])
      )
    ).toEqual(["sure harbour 2x1 number"]);
  });

  it("never picks one that had not aired when it was watched", async () => {
    expect(
      await match(
        [row("Harbour Lights: Season 2: Salt", "2021-06-01")],
        source([harbour])
      )
    ).toEqual(["not found harbour"]);
  });

  it("asks when the title is only close, or in another season", async () => {
    expect(
      await match(
        [
          row("Harbour Lights: Season 2: Anchors"),
          row("Harbour Lights: Season 2: Low Tide"),
        ],
        source([harbour])
      )
    ).toEqual(["check harbour 2x3 similar", "check harbour 1x1 other-season"]);
  });

  it("asks when two titles land on one episode", async () => {
    const one = { title: title("one", "One Winter"), episodes: numbered(1, 6) };
    expect(
      await match(
        [
          row("One Winter: Season 1: Episode 1"),
          row("One Winter: Season 1: Pilot"),
        ],
        source([one])
      )
    ).toEqual(["check one 1x1 number", "check one 1x1 number"]);
  });
});

describe("shows that share a name", () => {
  it("goes by whose episode titles they are", async () => {
    const other = {
      title: title("other", "Harbour Lights"),
      episodes: season(1, ["Low Tide", "Gull", "Net", "Oar"]),
    };
    expect(
      await match(
        [
          row("Harbour Lights: Season 1: Low Tide"),
          row("Harbour Lights: Season 1: The Lamp"),
          row("Harbour Lights: Season 2: Salt"),
        ],
        source([other, harbour])
      )
    ).toEqual([
      "sure harbour 1x1 title",
      "sure harbour 1x2 title",
      "sure harbour 2x1 title",
    ]);
  });

  it("asks when numbers are all there is to go by", async () => {
    const shows = ["a", "b"].map((id) => ({
      title: title(id, "One Winter"),
      episodes: numbered(1, 6),
    }));
    expect(
      await match([row("One Winter: Season 1: Episode 2")], source(shows))
    ).toEqual(["check a 1x2 number"]);
  });

  it("prefers the one named so over one called that in translation", async () => {
    const short = { title: title("short", "Maren"), episodes: numbered(1, 3) };
    const long = {
      title: title("long", "Life With Maren", { names: ["Maren"] }),
      episodes: numbered(1, 13),
    };
    expect(
      await match(
        [1, 2, 3, 4].map((n) => row(`Maren: Season 1: Episode ${n}`)),
        source([long, short])
      )
    ).toEqual([
      "check short 1x1 number",
      "check short 1x2 number",
      "check short 1x3 number",
      "not found short",
    ]);
  });

  it("is not sure of a translated name from numbers alone", async () => {
    const show = {
      title: title("show", "One Winter", { names: ["En vinter"] }),
      episodes: season(1, ["Frost", "Thaw"]),
    };
    expect(
      await match(
        [
          row("En vinter: Season 1: Frost"),
          row("En vinter: Season 1: Episode 2"),
        ],
        source([show])
      )
    ).toEqual(["sure show 1x1 title", "check show 1x2 number"]);
  });

  it("needs proof for a show that is only a search hit", async () => {
    const hit = { ...harbour, title: title("hit", "Something Else") };
    expect(
      await match([row("Harbour Lights: Season 1: Low Tide")], source([hit]))
    ).toEqual(["not found -"]);
  });
});

describe("titles in a language the catalogue lacks", () => {
  const rows = ["Tau", "Anker", "Salt"].map((name, i) =>
    row(`Harbour Lights: Sesong 2: ${name}s`, `2024-06-0${i + 1}`)
  );
  const other = {
    ...harbour,
    episodes: season(2, ["Morning", "Midday", "Evening"]),
  };

  it("places a whole season by order, as a guess", async () => {
    expect(await match(rows, source([other]))).toEqual([
      "check harbour 2x1 order",
      "check harbour 2x2 order",
      "check harbour 2x3 order",
    ]);
  });

  it("does so when every reading of the lines finds the same show", async () => {
    const chosen: TitleSource = {
      ...source([other]),
      findShows: async (query) => [{ ...other.title, name: query }],
    };
    expect(await match(rows, chosen)).toEqual([
      "check harbour 2x1 order",
      "check harbour 2x2 order",
      "check harbour 2x3 order",
    ]);
  });

  it("leaves half a season alone", async () => {
    expect(await match(rows.slice(1), source([other]))).toEqual([
      "not found harbour",
      "not found harbour",
    ]);
  });
});

describe("films", () => {
  it("is sure of the only one by that name", async () => {
    expect(
      await match(
        [row("Paper Moonrise")],
        source([], [title("film", "Paper Moonrise"), title("x", "Paper Moon")])
      )
    ).toEqual(["sure film"]);
  });

  it("asks when several share it, unless the year tells", async () => {
    const films = [
      title("old", "Paper Moonrise", { year: 1980 }),
      title("new", "Paper Moonrise", { year: 2015 }),
      title("later", "Paper Moonrise", { year: 2025 }),
    ];
    expect(await match([row("Paper Moonrise")], source([], films))).toEqual([
      "check old,new",
    ]);
    expect(
      await match(
        [row("Paper Moonrise", "2024-06-01", { type: "movie", year: 2015 })],
        source([], films)
      )
    ).toEqual(["sure new"]);
  });

  it("asks about a name that is only a translation", async () => {
    const film = title("film", "Paper Moonrise", { names: ["Papirmåne"] });
    expect(await match([row("Papirmåne")], source([], [film]))).toEqual([
      "check film",
    ]);
  });

  it("sets trailers aside", async () => {
    expect(await match([row("Paper Moonrise: Trailer")], source([]))).toEqual([
      "trailer",
    ]);
  });
});

describe("languagesOf", () => {
  it("goes by the word for season, the most used first", () => {
    const rows = [
      "Harbour Lights: Staffel 1: Ebbe",
      "Harbour Lights: Sesong 1: Fjære",
      "Harbour Lights: Sesong 2: Tau",
      "Paper Moonrise",
    ].map((title) => row(title));
    expect(languagesOf(rows)).toEqual(["nor", "deu"]);
    expect(languagesOf([row("Harbour Lights: Season 1: Salt")])).toEqual([]);
  });
});

describe("groupRows", () => {
  it("groups by show, oldest first, and splits nameless rows into runs", () => {
    const rows = [
      row(" : Episode 1", "2024-05-01"),
      row("Harbour Lights: Season 1: The Lamp", "2024-03-02"),
      row("Harbour Lights: Season 1: Low Tide", "2024-03-02"),
      row(" : Episode 2", "2024-02-02"),
      row(" : Episode 1", "2024-02-01"),
    ];
    const { groups, nameless } = groupRows(rows);
    expect(groups).toEqual([[rows[2], rows[1]]]);
    expect(nameless).toEqual([[rows[4], rows[3]], [rows[0]]]);
  });
});

describe("rows without a name", () => {
  const run = (...lengths: number[]) =>
    lengths.flatMap((length, day) =>
      Array.from({ length }, (_, i) =>
        row(` : Episode ${i + 1}`, `2024-06-${10 + day}`)
      )
    );
  const show = [...numbered(1, 5), ...numbered(2, 7), ...numbered(3, 6)];

  it("tells the length of each season", () => {
    expect(runLengths(run(5, 7, 3))).toEqual([5, 7, 3]);
  });

  it("puts an episode that started too early in its own season", () => {
    const rows = [3, 4, 1, 5, 1, 2].map((n) => row(` : Episode ${n}`));
    expect(runLengths(rows)).toEqual([5, 2]);
  });

  it("fits a show whose seasons are that long, the last one unfinished", () => {
    const rows = run(5, 7, 3);
    const found = assignRun(rows, show)!;
    expect(found).toHaveLength(15);
    expect(found.at(0)).toEqual({ row: rows[0], season: 1, number: 1 });
    expect(found.at(-1)).toEqual({ row: rows[14], season: 3, number: 3 });
  });

  it("takes only the show's part of the run", () => {
    const rows = run(5, 7, 6, 9);
    expect(assignRun(rows, show)).toHaveLength(18);
  });

  it("gives up when it fits nowhere or in several places", () => {
    expect(assignRun(run(8, 9), show)).toBeNull();
    expect(assignRun(run(3), show)).toBeNull();
  });
});
