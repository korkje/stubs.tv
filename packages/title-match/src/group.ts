import { isNameless } from "./read";
import { normalise } from "./text";
import type { HistoryRow } from "./types";

/** Nameless rows this many days apart are of different shows, or may be. */
const RUN_GAP_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const byDate = (a: HistoryRow, b: HistoryRow) =>
  (a.watchedOn ?? "").localeCompare(b.watchedOn ?? "");

/**
 * Splits a history into what can be matched on its own: the rows of one show,
 * or a film. Each group is one unit of work. Rows with no name come apart, as
 * runs watched close together, for the user to say what they were.
 *
 * Rows of one day keep the order of the file, turned round when the file runs
 * newest first, as they do.
 */
export function groupRows(rows: HistoryRow[]): {
  groups: HistoryRow[][];
  nameless: HistoryRow[][];
} {
  const first = rows.find((row) => row.watchedOn)?.watchedOn ?? "";
  const last = rows.findLast((row) => row.watchedOn)?.watchedOn ?? "";
  const ordered = (first > last ? rows.toReversed() : [...rows]).sort(byDate);

  const groups = new Map<string, HistoryRow[]>();
  const nameless: HistoryRow[][] = [];
  let previous = 0;
  for (const row of ordered) {
    if (isNameless(row.title)) {
      const day = Date.parse(row.watchedOn ?? "") || 0;
      if (nameless.length > 0 && day - previous <= RUN_GAP_DAYS * DAY_MS)
        nameless.at(-1)!.push(row);
      else nameless.push([row]);
      previous = day;
      continue;
    }
    const key = normalise(row.title.split(": ")[0]);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return { groups: [...groups.values()], nameless };
}
