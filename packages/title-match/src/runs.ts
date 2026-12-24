import { numberedName } from "./read";
import type { Episode, HistoryRow } from "./types";

// Rows that have lost their show's name still count: 24 episodes, then 25,
// then 23. That is close to a fingerprint, so once the user names a show we can
// say which of the rows are its episodes.

interface Numbered {
  row: HistoryRow;
  number: number;
}

const numberOf = (row: HistoryRow) =>
  row.episode ?? numberedName(row.title.replace(/^[\s:]+/, ""))?.number ?? null;

/** Splits a run where the numbers start over. */
function seasonsOf(run: HistoryRow[]): Numbered[][] {
  const entries: Numbered[] = [];
  for (const row of run) {
    const number = numberOf(row);
    if (number !== null) entries.push({ row, number });
  }

  const seasons: Numbered[][] = [];
  let ahead: Numbered[] = [];
  let last = Infinity;
  entries.forEach((entry, i) => {
    if (entry.number < last) {
      // "12, 1, 13, 1, 2": the next season began by itself before this one
      // was finished.
      if (entries[i + 1]?.number === last + 1) {
        ahead.push(entry);
        return;
      }
      seasons.push(ahead);
      ahead = [];
    }
    seasons.at(-1)!.push(entry);
    last = entry.number;
  });
  if (ahead.length > 0) seasons.push(ahead);
  return seasons;
}

/** The last episode number of each season in the run. */
export function runLengths(run: HistoryRow[]): number[] {
  return seasonsOf(run).map((season) => season.at(-1)!.number);
}

/**
 * Finds a show's seasons in a run, which may hold more than one show. Seasons
 * must end where the show's do, except the last of the run, which may have
 * been left halfway. Only the rows that are the show's come back.
 *
 * Null when it doesn't fit, or fits equally well in several places.
 */
export function assignRun(
  run: HistoryRow[],
  episodes: Episode[]
): { row: HistoryRow; season: number; number: number }[] | null {
  const seasons = seasonsOf(run);
  const size = new Map<number, number>();
  for (const { season, number } of episodes)
    if (season > 0) size.set(season, Math.max(size.get(season) ?? 0, number));

  let best = { from: 0, start: 0, count: 0 };
  let tied = false;
  for (let from = 0; from < seasons.length; from++) {
    for (const start of size.keys()) {
      let count = 0;
      while (from + count < seasons.length) {
        const length = seasons[from + count].at(-1)!.number;
        const has = size.get(start + count) ?? 0;
        const isLast = from + count === seasons.length - 1;
        if (isLast ? length > has : length !== has) break;
        count++;
      }
      if (count > best.count) {
        best = { from, start, count };
        tied = false;
      } else if (count === best.count) {
        tied = true;
      }
    }
  }
  // One season alone fits too many shows, unless it is all there is.
  if (tied || best.count === 0 || (best.count === 1 && seasons.length > 1))
    return null;

  return seasons
    .slice(best.from, best.from + best.count)
    .flatMap((season, i) =>
      season.map(({ row, number }) => ({ row, season: best.start + i, number }))
    );
}
