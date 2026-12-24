import type { MetadataProvider, NamedTitle, TitleKind } from "@stubs/metadata";
import type { Title, TitleSource } from "@stubs/title-match";

/** Requests to the provider at a time, from one run of the worker. */
const CONCURRENT = 8;

/** Thrown to stop a group that the run has no time left for. */
export class OutOfTime extends Error {}

export interface CountedSource extends TitleSource {
  /** Requests made so far, for the worker's budget. */
  calls: () => number;
}

/**
 * Looks titles up at the provider for one import, remembering the answers.
 * Titles are known by their provider id here; the worker turns those it keeps
 * into ours (ADR-0004). `languages` are the ones the history is written in.
 */
export function createTitleSource(
  provider: Pick<MetadataProvider, "findTitles" | "getEpisodeNames">,
  languages: string[],
  timeLeft: () => number
): CountedSource {
  let calls = 0;
  let running = 0;
  const waiting: (() => void)[] = [];

  async function ask<T>(requests: number, run: () => Promise<T>): Promise<T> {
    if (running >= CONCURRENT)
      await new Promise<void>((resolve) => waiting.push(resolve));
    else running++;
    try {
      if (timeLeft() <= 0) throw new OutOfTime("No time left in this run");
      calls += requests;
      return await run();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  }

  const answers = new Map<string, Promise<unknown>>();
  function once<T>(key: string, run: () => Promise<T>): Promise<T> {
    const known = answers.get(key);
    if (known) return known as Promise<T>;
    const answer = run();
    answers.set(key, answer);
    // A failure isn't an answer.
    answer.catch(() => answers.delete(key));
    return answer;
  }

  const spoken = new Map<string, string | null>();
  const toTitle = (title: NamedTitle): Title => {
    spoken.set(title.providerId, title.originalLanguage);
    return {
      id: title.providerId,
      name: title.name,
      originalName: title.originalName,
      year: title.year,
      names: title.names,
      aliases: title.aliases,
    };
  };
  const find = (kind: TitleKind, query: string) =>
    once(`${kind}:${query.toLowerCase()}`, async () =>
      (await ask(1, () => provider.findTitles(kind, query))).map(toTitle)
    );

  return {
    calls: () => calls,
    findShows: (query) => find("series", query),
    findMovies: (query) => find("movie", query),
    getEpisodes: (id) =>
      once(`episodes:${id}`, async () => {
        const original = spoken.get(id) ?? null;
        const wanted = [
          "eng",
          // Its own language needs no translation, so ask for the original.
          ...(original === "eng" ? [] : [null]),
          ...languages.filter((l) => l !== "eng" && l !== original),
        ];
        const episodes = await ask(wanted.length, () =>
          provider.getEpisodeNames(id, wanted)
        );
        return episodes.map((e) => ({
          season: e.seasonNumber,
          number: e.number,
          aired: e.aired,
          names: e.names,
        }));
      }),
  };
}
