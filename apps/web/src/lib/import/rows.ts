// What an import from anywhere is made of (docs/plans/import-inbox.md): the
// row every way in produces, checked and made ready for the queue.

import { createHash } from "node:crypto";
import { groupRows, type HistoryRow } from "@stubs/title-match";
import { MAX_ROWS } from "./limits";

/**
 * Rows matched as one. More of one show are split, so that a group is always
 * small enough for one run of the worker.
 */
const MAX_GROUP = 500;

export interface SentRow {
  title: string;
  type?: "movie" | "episode" | null;
  season?: number | null;
  episode?: number | null;
  episodeTitle?: string | null;
  year?: number | null;
  /** YYYY-MM-DD. */
  watchedOn?: string | null;
}

/** A row as import_rows stores it, before its job and user are added. */
export interface QueuedRow {
  group_no: number;
  position: number;
  title: string;
  type: string | null;
  season: number | null;
  episode: number | null;
  episode_title: string | null;
  year: number | null;
  watched_on: string | null;
  fingerprint: string;
  status: "pending" | "waiting";
  match: "nameless" | null;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

function text(v: unknown, what: string): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || v.length > 500)
    throw new Error(`Invalid ${what}`);
  // Postgres can't hold a null character.
  return v.replaceAll("\0", "").trim() || null;
}

function whole(
  v: unknown,
  what: string,
  min: number,
  max: number
): number | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max)
    throw new Error(`Invalid ${what}`);
  return v;
}

function day(v: unknown): string | null {
  const s = text(v, "date");
  if (s === null) return null;
  const at = /^(19|20)\d{2}-\d{2}-\d{2}$/.test(s)
    ? new Date(`${s}T00:00Z`)
    : null;
  // The round trip catches 31 February.
  if (!at || Number.isNaN(+at) || at.toISOString().slice(0, 10) !== s)
    throw new Error("Invalid date");
  return s;
}

/**
 * Server actions are a public endpoint, so rows are checked even though our
 * own client made them. A bad one throws: the client has already said which
 * lines it couldn't read.
 */
export function checkRows(rows: unknown): Omit<HistoryRow, "id">[] {
  if (!Array.isArray(rows) || rows.length === 0)
    throw new Error("Nothing to import");
  if (rows.length > MAX_ROWS)
    throw new Error(`Import too large: over ${MAX_ROWS} rows`);
  return rows.map((row: unknown) => {
    if (!isObject(row)) throw new Error("Invalid row");
    const title = text(row.title, "title");
    if (title === null) throw new Error("Invalid title");
    const { type } = row;
    if (type != null && type !== "movie" && type !== "episode")
      throw new Error("Invalid type");
    return {
      title,
      type: type ?? null,
      season: whole(row.season, "season", 0, 1000),
      episode: whole(row.episode, "episode", 0, 20_000),
      episodeTitle: text(row.episodeTitle, "episode title"),
      year: whole(row.year, "year", 1870, 2200),
      watchedOn: day(row.watchedOn),
    };
  });
}

const splitGroups = (groups: HistoryRow[][]) =>
  groups.flatMap((group) =>
    Array.from({ length: Math.ceil(group.length / MAX_GROUP) }, (_, i) =>
      group.slice(i * MAX_GROUP, (i + 1) * MAX_GROUP)
    )
  );

/** An agent's answers as import_take_answers takes them, checked as rows are. */
export function queueAnswers(answers: unknown) {
  // Its rows don't name one of the import's.
  const rows = checkRows(answers).map((row, i) => {
    const { line } = (answers as { line: unknown }[])[i];
    if (!Number.isSafeInteger(line)) throw new Error("Invalid line");
    return { ...row, id: line as number };
  });
  if (new Set(rows.map((row) => row.id)).size !== rows.length)
    throw new Error("Two answers for one line");
  const { groups } = groupRows(rows);
  return splitGroups(groups).flatMap((group, i) =>
    group.map(({ id, title, type, season, episode, episodeTitle, year }) => ({
      id,
      group: i,
      answer: { title, type, season, episode, episodeTitle, year },
    }))
  );
}

export function checkSource(source: unknown): string {
  const name = text(source, "source");
  if (name === null || name.length > 40) throw new Error("Invalid source");
  return name;
}

/**
 * Orders the rows, groups what is matched together, and gives each the
 * fingerprint that recognises it when it is sent again. The same row twice is
 * one: a day is all we know.
 */
export function queueRows(
  rows: Omit<HistoryRow, "id">[],
  source: string,
  userId: string
): QueuedRow[] {
  const { groups, nameless } = groupRows(
    rows.map((row, id) => ({ ...row, id }))
  );
  const split = splitGroups(groups);

  const queued: QueuedRow[] = [];
  const seen = new Map<string, number>();
  const add = (row: HistoryRow, group: number, isNameless: boolean) => {
    const key = JSON.stringify([
      userId,
      source.toLowerCase(),
      row.title,
      row.season,
      row.episode,
      row.episodeTitle,
      row.watchedOn,
    ]);
    const times = (seen.get(key) ?? 0) + 1;
    seen.set(key, times);
    // Two nameless "Episode 1" of one day can be two shows.
    if (times > 1 && !isNameless) return;
    queued.push({
      group_no: group,
      position: queued.length,
      title: row.title,
      type: row.type,
      season: row.season,
      episode: row.episode,
      episode_title: row.episodeTitle,
      year: row.year,
      watched_on: row.watchedOn,
      fingerprint: createHash("sha256")
        .update(`${key}${times}`)
        .digest("base64url"),
      // Nothing to look up: only the user can say what they were.
      status: isNameless ? "waiting" : "pending",
      match: isNameless ? "nameless" : null,
    });
  };
  split.forEach((group, i) => group.forEach((row) => add(row, i, false)));
  nameless.forEach((run, i) =>
    run.forEach((row) => add(row, split.length + i, true))
  );
  return queued;
}
