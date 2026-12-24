import { isTrailer, numberedName, readings, type Reading } from "./read";
import { normalise, normaliseTitle, similarity } from "./text";
import type {
  Episode,
  EpisodeMatch,
  HistoryRow,
  MovieMatch,
  RowMatch,
  Title,
  TitleSource,
  Why,
} from "./types";

/** Shows looked into for one group. Each costs several lookups. */
const MAX_SHOWS = 8;
/** Names searched for in one group, the most used first. */
const MAX_QUERIES = 6;
/** Different episode titles that settle which show it is. One can be chance. */
const PROOF = 3;
/** Below this, two titles are not the same one spelt differently. */
const SIMILAR = 0.75;
/** A season this short proves nothing by its length. */
const MIN_ORDERED = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** How a title answers to the name in the file, best first. */
const NAMED = {
  /** That is its name. */
  main: 0,
  /** Its name in some language. Any language: a name can be one show's own
   *  and another's in translation, so this alone settles nothing. */
  translated: 1,
  /** It also goes by it. */
  alias: 2,
  /** It is only a search hit. */
  no: 3,
};
type Named = keyof typeof NAMED;

interface Candidate {
  title: Title;
  /** The name it was found by. */
  query: string;
  named: Named;
  episodes: Episode[];
}

interface Fit {
  row: HistoryRow;
  why: Exclude<Why, "order">;
  episode: Episode;
  /** The line had more in it than was understood. */
  loose: boolean;
  /** Nothing about the fit itself is in doubt, if the show is right. */
  clean: boolean;
}

/** Without "Chapter 3:", "(No. 88)", "The" and the ways of writing "part 2". */
function core(name: string): string {
  const text = normalise(name)
    .replace(/ no \d+(?= |$)/, "")
    .replace(/ (?:part|del|teil|pt) (\d+)$/, " $1");
  return (numberedName(text)?.rest || text).replace(/^(?:the|an?) (?=.)/, "");
}

/** Aired when it was watched. A day's grace, since dates have no time zone. */
function out(episode: Episode, row: HistoryRow): boolean {
  if (!episode.aired || !row.watchedOn) return true;
  return Date.parse(episode.aired) <= Date.parse(row.watchedOn) + DAY_MS;
}

function namedBy(title: Title, query: string): Named {
  const wanted = normaliseTitle(query);
  const has = (names: string[]) =>
    names.some((name) => normaliseTitle(name) === wanted);
  if (has([title.name, title.originalName ?? ""])) return "main";
  if (has(title.names)) return "translated";
  return has(title.aliases) ? "alias" : "no";
}

function fitReading(
  row: HistoryRow,
  reading: Reading,
  all: Episode[]
): Fit | null {
  const known = all.filter((episode) => out(episode, row));
  const regular = known.filter((episode) => episode.season > 0);
  const season = reading.season;
  const within =
    season === null ? regular : known.filter((e) => e.season === season);
  const fit = (why: Fit["why"], episode: Episode, clean: boolean): Fit => ({
    row,
    why,
    episode,
    loose: reading.loose,
    clean: clean && episode.aired !== null,
  });

  const name = normalise(reading.name);
  const numbered = numberedName(reading.name);
  const plain = name !== "" && !(numbered && !numbered.rest);

  if (plain) {
    const wanted = core(reading.name);
    const titled = (episodes: Episode[]) =>
      episodes.filter((episode) =>
        episode.names.some((n) => normalise(n) === name || core(n) === wanted)
      );
    const here = titled(within);
    if (here.length > 0) return fit("title", here[0], here.length === 1);
    const elsewhere = titled(known);
    if (elsewhere.length === 1) return fit("other-season", elsewhere[0], false);
    // Catalogues call it by its real title, services by what it is.
    if (/^pilot(?:episode|avsnitt|folge)?$/.test(name) && (season ?? 1) === 1) {
      const pilot = regular.find((e) => e.season === 1 && e.number === 1);
      if (pilot) return fit("number", pilot, true);
    }
  }

  const number = reading.episode;
  if (number !== null) {
    // Without a season a number only means something when there is one.
    const only = new Set(regular.map((e) => e.season)).size === 1;
    const list = season !== null || only ? within : [];
    const direct = list.find((e) => e.number === number);
    // "Season 5: Chapter 53" counts from the start of the show.
    const running = regular[number - 1];
    const episode =
      direct ??
      (season !== null && running?.season === season ? running : null);
    // A title we couldn't find beside the number leaves room for doubt.
    if (episode) return fit("number", episode, !plain);
  }

  if (plain) {
    const wanted = core(reading.name);
    let best: Episode | null = null;
    let score = SIMILAR;
    for (const episode of within) {
      for (const n of episode.names) {
        const s = similarity(core(n), wanted);
        if (s > score) {
          best = episode;
          score = s;
        }
      }
    }
    if (best) return fit("similar", best, false);
  }
  return null;
}

const RANK: Record<Fit["why"], number> = {
  title: 0,
  number: 1,
  "other-season": 2,
  similar: 3,
};

function bestFit(row: HistoryRow, candidate: Candidate): Fit | null {
  let best: Fit | null = null;
  for (const reading of readings(row)) {
    if (reading.show !== candidate.query) continue;
    const fit = fitReading(row, reading, candidate.episodes);
    if (fit && (!best || RANK[fit.why] < RANK[best.why])) best = fit;
  }
  return best;
}

/** Different episodes known by their own title. */
function proof(fits: Fit[]): number {
  return new Set(
    fits
      .filter((fit) => fit.why === "title")
      .map((fit) => `${fit.episode.season}/${fit.episode.number}`)
  ).size;
}

async function findCandidates(
  rows: HistoryRow[],
  source: TitleSource
): Promise<Candidate[]> {
  const uses = new Map<string, number>();
  for (const row of rows)
    for (const show of new Set(readings(row).map((reading) => reading.show)))
      uses.set(show, (uses.get(show) ?? 0) + 1);
  const queries = [...uses]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_QUERIES)
    .map(([query]) => query);

  const found: Omit<Candidate, "episodes">[] = [];
  for (const query of queries) {
    const titles = await source.findShows(query);
    const named = titles.map((title) => ({
      title,
      query,
      named: namedBy(title, query),
    }));
    const real = named.filter((candidate) => candidate.named !== "no");
    // Only a search hit: worth a look, since its episodes may prove it.
    found.push(...(real.length > 0 ? real.slice(0, 4) : named.slice(0, 2)));
  }

  const picked = found
    .sort((a, b) => NAMED[a.named] - NAMED[b.named])
    .slice(0, MAX_SHOWS);
  return Promise.all(
    picked.map(async (candidate) => ({
      ...candidate,
      episodes: (await source.getEpisodes(candidate.title.id)).toSorted(
        (a, b) => a.season - b.season || a.number - b.number
      ),
    }))
  );
}

function toMatch(
  fit: Pick<Fit, "row" | "episode">,
  show: Title,
  why: Why,
  sure: boolean
): EpisodeMatch {
  return {
    row: fit.row,
    kind: "episode",
    sure,
    why,
    show,
    season: fit.episode.season,
    number: fit.episode.number,
  };
}

/**
 * Hands each row to the show that explains most of the group, then the rest
 * to the next. One show's rows prove each other: a name shared by two shows is
 * settled by whose episode titles they are.
 */
function assignShows(
  rows: HistoryRow[],
  candidates: Candidate[]
): { matches: EpisodeMatch[]; proven: Set<string> } {
  const matches: EpisodeMatch[] = [];
  const proven = new Set<string>();
  let left = rows;
  let open = candidates;
  let nameTaken = false;

  while (left.length > 0) {
    const fits = open
      .map((candidate) => {
        const fitting = left
          .map((row) => bestFit(row, candidate))
          .filter((fit) => fit !== null);
        const titles = proof(fitting);
        // Any show has an episode 3. Numbers alone only speak for the show
        // that has the name itself, before one that has it in translation.
        const weak = titles === 0 && candidate.named !== "main";
        return { candidate, fits: fitting, titles, weak };
      })
      .filter(
        ({ candidate, fits: fitting, titles, weak }) =>
          fitting.length > 0 &&
          (candidate.named !== "no" || titles >= 2) &&
          !(weak && nameTaken)
      )
      .sort(
        (a, b) =>
          Number(a.weak) - Number(b.weak) ||
          b.titles * 3 + b.fits.length - (a.titles * 3 + a.fits.length) ||
          NAMED[a.candidate.named] - NAMED[b.candidate.named]
      );
    const best = fits[0];
    if (!best) break;

    const { title, named } = best.candidate;
    const isProven = best.titles >= PROOF;
    if (isProven) proven.add(title.id);
    if (named === "main") nameTaken = true;
    // Another show by the same name that explains just as much, or by a lesser
    // name that explains more. One that lacks an episode the group has is not
    // the one that was watched.
    const contested = fits
      .slice(1)
      .some(
        (rival) =>
          rival.candidate.title.id !== title.id &&
          rival.titles >= best.titles &&
          (NAMED[rival.candidate.named] <= NAMED[named]
            ? rival.fits.length >= best.fits.length
            : rival.candidate.named === "translated" &&
              rival.fits.length > best.fits.length)
      );
    for (const fit of best.fits) {
      const sure =
        fit.clean &&
        (isProven
          ? !fit.loose || fit.why === "title"
          : !contested &&
            !fit.loose &&
            // Same name for the show and for its episode is no coincidence.
            (named === "main" ||
              (named === "translated" && fit.why === "title")));
      matches.push(toMatch(fit, title, fit.why, sure));
    }
    const done = new Set(best.fits.map((fit) => fit.row));
    left = left.filter((row) => !done.has(row));
    open = open.filter((candidate) => candidate !== best.candidate);
  }
  return { matches, proven };
}

/**
 * Titles in a language the catalogue doesn't have. When as many episodes were
 * seen as the season has, their order says which is which. Always a guess.
 */
function placeByOrder(
  rows: HistoryRow[],
  matches: EpisodeMatch[],
  candidates: Candidate[]
): EpisodeMatch[] {
  const matched = new Map(matches.map((match) => [match.row, match]));
  const named = candidates.filter((candidate) => candidate.named !== "no");
  // The show most of the group belongs to, or the only one there is.
  const count = (c: Candidate) =>
    matches.filter((match) => match.show.id === c.title.id).length;
  const [first, ...others] = named.toSorted((a, b) => count(b) - count(a));
  // The same show can be there under several readings of the lines.
  const second = others.find((c) => c.title.id !== first.title.id);
  if (!first || (second && count(first) === count(second))) return [];

  const seasons = new Map<number | null, HistoryRow[]>();
  for (const row of rows) {
    const reading = readings(row).find((r) => r.show === first.query);
    if (!reading || reading.loose) continue;
    seasons.set(reading.season, [...(seasons.get(reading.season) ?? []), row]);
  }

  const placed: EpisodeMatch[] = [];
  for (const [season, seen] of seasons) {
    if (seen.every((row) => matched.has(row))) continue;
    // Seen again later doesn't change the order of the first time.
    const titles = [...new Set(seen.map((row) => row.title))];
    const lastRow = seen.at(-1)!;
    const lists = [...new Set(first.episodes.map((e) => e.season))]
      .filter((s) => s > 0 && (season === null || s === season))
      .map((s) =>
        first.episodes.filter((e) => e.season === s && out(e, lastRow))
      )
      .filter((list) => list.length === titles.length);
    if (titles.length < MIN_ORDERED || lists.length !== 1) continue;
    const list = lists[0];
    const at = (row: HistoryRow) => list[titles.indexOf(row.title)];
    const agrees = seen.every((row) => {
      const match = matched.get(row);
      return (
        !match ||
        (match.show.id === first.title.id &&
          match.season === at(row).season &&
          match.number === at(row).number)
      );
    });
    if (!agrees) continue;
    for (const row of seen)
      if (!matched.has(row))
        placed.push(
          toMatch({ row, episode: at(row) }, first.title, "order", false)
        );
  }
  return placed;
}

async function matchMovie(
  row: HistoryRow,
  source: TitleSource
): Promise<MovieMatch | null> {
  const found = await source.findMovies(row.title);
  const seenIn = row.watchedOn ? Number(row.watchedOn.slice(0, 4)) : Infinity;
  const candidates = found
    .map((title) => ({ title, named: namedBy(title, row.title) }))
    .filter(
      ({ title, named }) =>
        named !== "no" &&
        (title.year ?? 0) <= seenIn &&
        (row.year === null ||
          title.year === null ||
          Math.abs(title.year - row.year) <= 1)
    )
    .sort((a, b) => NAMED[a.named] - NAMED[b.named]);
  if (candidates.length === 0) return null;
  const [first, second] = candidates;
  return {
    row,
    kind: "movie",
    sure:
      first.title.year !== null &&
      first.named === "main" &&
      // An alias is no rival to a name.
      (!second || second.named === "alias"),
    candidates: candidates.map(({ title }) => title),
  };
}

/** Two titles can't both be the same episode, so neither is certain. */
function doubtShared(matches: EpisodeMatch[]): EpisodeMatch[] {
  const titles = new Map<string, Set<string>>();
  const key = (match: EpisodeMatch) =>
    `${match.show.id}/${match.season}/${match.number}`;
  const label = (row: HistoryRow) =>
    normalise(`${row.title} ${row.episodeTitle ?? ""}`);
  for (const match of matches) {
    const set = titles.get(key(match)) ?? new Set();
    titles.set(key(match), set.add(label(match.row)));
  }
  return matches.map((match) =>
    titles.get(key(match))!.size > 1 && match.why !== "title"
      ? { ...match, sure: false }
      : match
  );
}

/**
 * Matches the rows of one group (groupRows), oldest first. Every row comes
 * back once.
 */
export async function matchGroup(
  rows: HistoryRow[],
  source: TitleSource
): Promise<RowMatch[]> {
  const result: RowMatch[] = rows
    .filter((row) => isTrailer(row.title))
    .map((row) => ({ row, kind: "trailer" }));
  const real = rows.filter((row) => !isTrailer(row.title));

  const maybeEpisodes = real.filter(
    (row) => row.type !== "movie" && readings(row).length > 0
  );
  const candidates = await findCandidates(maybeEpisodes, source);
  const { matches, proven } = assignShows(maybeEpisodes, candidates);
  matches.push(...placeByOrder(maybeEpisodes, matches, candidates));

  const byRow = new Map(
    doubtShared(matches).map((match) => [match.row, match])
  );
  for (const row of real) {
    const match = byRow.get(row);
    // "Name: Something" is as likely a film or a special, unless the show is
    // beyond doubt or the line names a season.
    const settled =
      match &&
      (row.type === "episode" ||
        proven.has(match.show.id) ||
        readings(row).some((reading) => reading.season !== null));
    if (settled) {
      result.push(match);
      continue;
    }
    const isEpisode =
      row.type === "episode" ||
      readings(row).some((reading) => reading.season !== null);
    const movie = isEpisode ? null : await matchMovie(row, source);
    if (movie) {
      result.push(match ? { ...movie, sure: false } : movie);
      continue;
    }
    if (match) {
      result.push(match);
      continue;
    }
    const shows = candidates.filter(
      (candidate) =>
        candidate.named === "main" &&
        readings(row).some((reading) => reading.show === candidate.query)
    );
    result.push({
      row,
      kind: "not-found",
      show: shows.length === 1 ? shows[0].title : null,
    });
  }
  return result;
}
