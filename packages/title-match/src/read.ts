import { normalise } from "./text";
import type { HistoryRow } from "./types";

// Services write a whole episode on one line, in the profile's language:
// "Show: Season 2: Title", but also "Show: Subtitle: Title", or a show with a
// colon in its name. A line is therefore read every way it could be meant, and
// the catalogue settles which one is true.

/** One way to read a line. */
export interface Reading {
  show: string;
  season: number | null;
  /** The episode's title as written, or empty when only numbers are given. */
  name: string;
  episode: number | null;
  /** Something between the show and the episode was not understood. */
  loose: boolean;
}

const SEASON =
  /^(?:season|series|sesong|sasong|saeson|staffel|saison|temporada|stagione|seizoen|kausi|part|del|teil|volume|vol|book|bok|collection|samling) (\d{1,3})$/;
const ONLY_SEASON = /^(?:limited series|mini ?serien?|mini series)$/;
const EPISODE =
  /^(?:episode|ep|chapter|kapittel|kapitel|part|del|teil|avsnitt|afsnit|folge|episodio|capitulo|aflevering) (\d{1,4}|[a-z]+)(?: (.+))?$/;

const NUMBERS = [
  ["one", "en", "ett"],
  ["two", "to"],
  ["three", "tre"],
  ["four", "fire"],
  ["five", "fem"],
  ["six", "seks"],
  ["seven", "sju", "syv"],
  ["eight", "atte"],
  ["nine", "ni"],
  ["ten", "ti"],
  ["eleven", "elleve"],
  ["twelve", "tolv"],
];
const WORDS = new Map(
  NUMBERS.flatMap((words, i) => words.map((word) => [word, i + 1] as const))
);

function seasonIn(part: string, show: string): number | null {
  const text = normalise(part);
  if (ONLY_SEASON.test(text)) return 1;
  const named = SEASON.exec(text);
  if (named) return Number(named[1]);
  // "Harbour Lights: Harbour Lights 2: …"
  const numbered = /^(.+) (\d{1,2})$/.exec(text);
  return numbered && normalise(show).includes(numbered[1])
    ? Number(numbered[2])
    : null;
}

/** "Chapter three: The Lamp" → 3 and "the lamp". */
export function numberedName(
  name: string
): { number: number; rest: string } | null {
  const match = EPISODE.exec(normalise(name));
  if (!match) return null;
  const number = Number(match[1]) || WORDS.get(match[1]);
  return number ? { number, rest: match[2] ?? "" } : null;
}

export function readings(row: HistoryRow): Reading[] {
  if (row.episodeTitle || row.episode !== null || row.season !== null) {
    return [
      {
        show: row.title,
        season: row.season,
        name: row.episodeTitle ?? "",
        episode: row.episode,
        loose: false,
      },
    ];
  }

  const parts = row.title.split(": ").map((part) => part.trim());
  const found: Reading[] = [];
  const add = (
    show: string,
    season: number | null,
    name: string[],
    loose: boolean
  ) => {
    if (name.length === 0) return;
    const text = name.join(": ");
    found.push({
      show,
      season,
      name: text,
      episode: numberedName(text)?.number ?? null,
      loose,
    });
  };

  // The longest show name first: the most specific reading.
  for (let at = parts.length - 1; at >= 1; at--) {
    const show = parts.slice(0, at).join(": ");
    // "Show: SHOW: Episode 8" says nothing with its second part.
    const from = normalise(parts[at]) === normalise(show) ? at + 1 : at;
    const rest = parts.slice(from);
    const seasonAt = rest.findIndex((part) => seasonIn(part, show) !== null);
    if (seasonAt >= 0 && seasonAt < rest.length - 1) {
      add(
        show,
        seasonIn(rest[seasonAt], show),
        rest.slice(seasonAt + 1),
        seasonAt > 0
      );
      continue;
    }
    add(show, null, rest, false);
    if (rest.length > 1) add(show, null, rest.slice(-1), true);
  }
  return found;
}

/** The season a line names, however it is read. */
export function seasonOf(row: HistoryRow): number | null {
  return readings(row).find(({ season }) => season !== null)?.season ?? null;
}

const LANGUAGES: [RegExp, string[]][] = [
  [/^sesong \d/, ["nor"]],
  [/^sasong \d/, ["swe"]],
  [/^saeson \d/, ["dan"]],
  [/^kausi \d/, ["fin"]],
  [/^staffel \d/, ["deu"]],
  [/^seizoen \d/, ["nld"]],
  [/^saison \d/, ["fra"]],
  [/^stagione \d/, ["ita"]],
  [/^temporada \d/, ["spa", "por"]],
];

/**
 * The languages a history is written in, English aside, as ISO 639-2 codes.
 * Each costs a lookup per show, so only what the word for "season" gives away.
 */
export function languagesOf(rows: HistoryRow[]): string[] {
  const uses = new Map<string[], number>();
  for (const row of rows)
    for (const part of row.title.split(": ")) {
      const text = normalise(part);
      const known = LANGUAGES.find(([word]) => word.test(text))?.[1];
      if (known) uses.set(known, (uses.get(known) ?? 0) + 1);
    }
  return [...uses]
    .sort((a, b) => b[1] - a[1])
    .flatMap(([codes]) => codes)
    .slice(0, 2);
}

export function isTrailer(title: string): boolean {
  return /(?:^|: )(?:official |offisiell )?(?:teaser|trailer)\b/i.test(title);
}

/** " : Episode 23": the service no longer says of what. */
export function isNameless(title: string): boolean {
  return /^\s*:/.test(title);
}
