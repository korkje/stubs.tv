// Reads a file of watch history in the browser (docs/plans/import-inbox.md):
// Netflix's own, or a list in our format. Whatever can't be read is left out
// and reported with its line, never guessed at. Its limits are those the
// server holds rows to (rows.ts), so that nothing it lets through is refused.

import { isNameless, type HistoryRow } from "@stubs/title-match";
import { parseCsv } from "@stubs/tvtime-import";
import { MAX_ROWS } from "./limits";

export type FileRow = Omit<HistoryRow, "id">;

export type SkipReason = "cells" | "title" | "long" | "date" | "number";

/** A date that reads two ways, and both of them. */
export interface DateQuestion {
  written: string;
  /** YYYY-MM-DD. */
  dayFirst: string;
  monthFirst: string;
}

export interface HistoryFile {
  format: "netflix" | "list";
  rows: FileRow[];
  /** Of them, those that don't say which show they are of. */
  nameless: number;
  skipped: { line: number; reason: SkipReason }[];
  /** Columns we have no use for, as the file names them. */
  ignored: string[];
  /** Set when only the user can say whether the day or month comes first. */
  question: DateQuestion | null;
}

/** Its message is for the user. */
export class HistoryFileError extends Error {}

const COLUMNS: Record<string, string> = {
  title: "title",
  type: "type",
  season: "season",
  episode: "episode",
  episode_title: "episodeTitle",
  year: "year",
  watched_on: "watchedOn",
  watched_at: "watchedOn",
  date: "watchedOn",
};

export const TYPES: Record<string, FileRow["type"]> = {
  movie: "movie",
  film: "movie",
  episode: "episode",
  show: "episode",
  series: "episode",
  tv: "episode",
};

/** A file's bytes as text. Spreadsheets don't all save as UTF-8. */
export function decodeFile(bytes: Uint8Array): string {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b)
    throw new HistoryFileError(
      "This is a spreadsheet or a ZIP file. Save the spreadsheet as CSV, and choose that file instead."
    );
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    return new TextDecoder("utf-16le").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function readHistoryFile(
  text: string,
  /** The answer to `question`, once the user gave it. */
  dayFirst: boolean | null = null,
  now: number = Date.now()
): HistoryFile {
  const { header, rows, malformed, unclosed } = parseCsv(
    text,
    separatorOf(text)
  );
  const names = header.map((name) =>
    name.toLowerCase().replaceAll(/[\s_-]+/g, "_")
  );
  // Its export of the whole account mixes everyone's history.
  if (names.includes("profile_name"))
    throw new HistoryFileError(
      "This file has the history of every profile. Open the profile you want on Netflix, and download its watch history from there."
    );
  if (!names.includes("title"))
    throw new HistoryFileError(
      "The first line of the file has to name its columns, and one of them has to be “title”."
    );
  if (unclosed !== null)
    throw new HistoryFileError(
      `A quotation mark on line ${unclosed} is never closed, so what follows can’t be read.`
    );
  if (rows.length > MAX_ROWS)
    throw new HistoryFileError(
      `This file has ${rows.length.toLocaleString("en")} lines, and one import can have ${MAX_ROWS.toLocaleString("en")}. Split it in two.`
    );

  const column = new Map<string, string>();
  const ignored: string[] = [];
  header.forEach((name, i) => {
    const field = COLUMNS[names[i]];
    if (field && !column.has(field)) column.set(field, name);
    else if (name) ignored.push(name);
  });
  const format =
    header.length === 2 && header[0] === "Title" && header[1] === "Date"
      ? "netflix"
      : "list";

  const lines = rows
    .filter(({ cells }) => Object.values(cells).some((cell) => cell.trim()))
    .map(({ line, cells }) => ({
      line,
      cell: (field: string) => (cells[column.get(field) ?? ""] ?? "").trim(),
    }));
  const tomorrow = isoDay(now + 24 * 60 * 60 * 1000);
  const order = orderOf(
    lines.map((line) => line.cell("watchedOn")),
    tomorrow
  );
  const isDayFirst = dayFirst ?? order.dayFirst;

  const read: FileRow[] = [];
  const skipped: HistoryFile["skipped"] = malformed.map(({ line }) => ({
    line,
    reason: "cells",
  }));
  for (const { line, cell } of lines) {
    const title = cell("title");
    const episodeTitle = cell("episodeTitle");
    const date = cell("watchedOn");
    const watchedOn = date ? readDate(date, isDayFirst, tomorrow) : null;
    const season = whole(cell("season"), 0, 1000);
    const episode = whole(cell("episode"), 0, 20_000);
    const year = whole(cell("year"), 1870, 2200);

    const reason: SkipReason | null = !title
      ? "title"
      : title.length > 500 || episodeTitle.length > 500
        ? "long"
        : date && !watchedOn
          ? "date"
          : season === false || episode === false || year === false
            ? "number"
            : null;
    if (reason) {
      skipped.push({ line, reason });
      continue;
    }
    read.push({
      title,
      type:
        format === "netflix"
          ? // An episode's line has the show's name and a colon before it.
            title.includes(": ") || isNameless(title)
            ? null
            : "movie"
          : (TYPES[cell("type").toLowerCase()] ?? null),
      season: season as number | null,
      episode: episode as number | null,
      episodeTitle: episodeTitle || null,
      year: year as number | null,
      watchedOn,
    });
  }
  if (read.length === 0)
    throw new HistoryFileError(
      skipped.length > 0
        ? "None of the lines in this file could be read."
        : "There is nothing in this file."
    );

  return {
    format,
    rows: read,
    nameless: read.filter((row) => isNameless(row.title)).length,
    skipped: skipped.sort((a, b) => a.line - b.line),
    ignored,
    question: order.question,
  };
}

/** Whichever the first line has most of. */
export function separatorOf(text: string): string {
  const first = /^.*/.exec(text.replace(/^\ufeff/, ""))![0];
  const uses = (separator: string) => first.split(separator).length;
  return [",", ";", "\t"].reduce((a, b) => (uses(b) > uses(a) ? b : a));
}

/** Null when empty, false when it isn't a whole number in range. */
export function whole(text: string, min: number, max: number): number | null | false {
  if (!text) return null;
  // Tools that hold a column as decimals write "3.0".
  const number = /^\d+(?:\.0+)?$/.test(text) ? Number(text) : NaN;
  return number >= min && number <= max ? number : false;
}

const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10);

/** Null for a day that doesn't exist, or hasn't been yet. */
function dayOf(
  year: string,
  month: string,
  day: string,
  tomorrow: string
): string | null {
  const y = year.length === 2 ? `20${year}` : year;
  const iso = `${y}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const at = Date.parse(`${iso}T00:00Z`);
  // The round trip catches 31 February.
  if (Number.isNaN(at) || isoDay(at) !== iso) return null;
  return iso >= "1900-01-01" && iso <= tomorrow ? iso : null;
}

const YEAR_FIRST = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?:[T ].*)?$/;
const YEAR_LAST = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?:,? .*)?$/;

function readDate(
  text: string,
  dayFirst: boolean,
  tomorrow: string
): string | null {
  const plain = YEAR_FIRST.exec(text);
  if (plain) return dayOf(plain[1], plain[3], plain[4], tomorrow);
  const parts = YEAR_LAST.exec(text);
  if (!parts) return null;
  const [, a, separator, b, year] = parts;
  // Dates with dots have the day first everywhere they are used.
  return dayFirst || separator === "."
    ? dayOf(year, b, a, tomorrow)
    : dayOf(year, a, b, tomorrow);
}

/**
 * Whether the day comes first in dates like 3/4/26. One date that only reads
 * one way settles it for the file. With none, or some of each, it is asked.
 */
function orderOf(
  dates: string[],
  tomorrow: string
): { dayFirst: boolean; question: DateQuestion | null } {
  let onlyDay = false;
  let onlyMonth = false;
  let either: DateQuestion | null = null;
  for (const written of dates) {
    const dayFirst = readDate(written, true, tomorrow);
    const monthFirst = readDate(written, false, tomorrow);
    if (dayFirst === monthFirst) continue;
    if (!monthFirst) onlyDay = true;
    else if (!dayFirst) onlyMonth = true;
    else either ??= { written, dayFirst, monthFirst };
  }
  return {
    dayFirst: onlyDay && !onlyMonth,
    question: onlyDay === onlyMonth ? either : null,
  };
}
