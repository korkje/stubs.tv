// Which episode each line of a show is, as the user says it (EpisodePicker).

import type { ShowEpisode, ShowLine } from "./types";

export const episodeKey = (e: { season: number; number: number }) =>
  `${e.season}-${e.number}`;

export interface Choice {
  /** An episode's key, or null for none. */
  episode: string | null;
  /** Filled in after another line, and moved along with it. */
  follows: boolean;
}

/** Lines further apart than this weren't watched one after the other. */
const GAP_MS = 14 * 24 * 60 * 60 * 1000;

function farApart(a: ShowLine, b: ShowLine): boolean {
  if (!a.watchedOn || !b.watchedOn) return false;
  return Date.parse(b.watchedOn) - Date.parse(a.watchedOn) > GAP_MS;
}

/** By the line's id. */
export type Choices = Record<number, Choice>;

export function firstChoices(lines: ShowLine[]): Choices {
  return Object.fromEntries(
    lines.map(({ id, episode }) => [id, { episode, follows: false }])
  );
}

/**
 * Gives a line its episode, and the open lines after it the episodes after
 * that: a season is mostly watched in order. Episodes other lines have are
 * passed over. It stops at a line that has one, at a break of two weeks, and
 * where the season ends.
 */
export function choose(
  choices: Choices,
  lines: ShowLine[],
  episodes: ShowEpisode[],
  id: number,
  key: string | null
): Choices {
  const next: Choices = { ...choices, [id]: { episode: key, follows: false } };
  const at = lines.findIndex((line) => line.id === id);
  const after: ShowLine[] = [];
  let isRun = true;
  for (const [i, line] of lines.slice(at + 1).entries()) {
    const { episode, follows } = next[line.id];
    if ((episode !== null && !follows) || line.season !== lines[at].season)
      break;
    // Past a break they no longer follow, but give up what they had.
    isRun &&= !farApart(lines[at + i], line);
    if (isRun) after.push(line);
    next[line.id] = { episode: null, follows: false };
  }
  if (key === null) return next;

  const used = new Set(Object.values(next).map(({ episode }) => episode));
  let from = episodes.findIndex((episode) => episode.key === key);
  let previous = lines[at].title;
  for (const line of after) {
    // The same line again is the same episode, seen once more.
    if (line.title !== previous) {
      const { season } = episodes[from];
      do from++;
      while (episodes[from]?.taken || used.has(episodes[from]?.key));
      if (episodes[from]?.season !== season) break;
      previous = line.title;
    }
    next[line.id] = { episode: episodes[from].key, follows: true };
  }
  return next;
}

/** Searched by name or number: "saturn", "e5", "s2 e5". */
export function findEpisodes(
  episodes: ShowEpisode[],
  query: string
): ShowEpisode[] {
  const words = plain(query).split(" ").filter(Boolean);
  if (words.length === 0) return episodes;
  return episodes.filter(({ season, number, name }) => {
    const code = `s${season}e${number}`;
    const has = plain(name ?? "");
    return words.every((word) =>
      /^(?:s\d+)?(?:e\d+)?$/.test(word)
        ? word === code || word === `s${season}` || word === `e${number}`
        : has.includes(word)
    );
  });
}

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
