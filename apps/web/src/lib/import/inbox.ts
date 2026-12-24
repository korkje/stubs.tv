import "server-only";

import {
  assignRun,
  languagesOf,
  matchGroup,
  runLengths,
  seasonOf,
  type HistoryRow,
  type TitleSource,
} from "@stubs/title-match";
import { ensureSeriesIngested } from "@/lib/metadata/ingest";
import { getMetadataProvider } from "@/lib/metadata/provider";
import type { createClient } from "@/lib/supabase/server";
import { createTitleSource } from "./title-source";
import { episodeKey } from "./episodes";
import type {
  Inbox,
  InboxBundle,
  InboxCounts,
  InboxLine,
  OpenLine,
  ShowChoice,
} from "./types";

type Client = Awaited<ReturnType<typeof createClient>>;

/** What the API returns at most in one answer. */
const PAGE = 1_000;
/** Ids in one filter, which travels in the URL. */
const IDS = 200;

function fail(context: string, error: { message: string } | null): void {
  if (error) throw new Error(`Could not ${context}: ${error.message}`);
}

/** Null when there is no such import from anywhere, or it isn't the caller's. */
export async function readInbox(
  supabase: Client,
  jobId: number
): Promise<Inbox | null> {
  const [{ data: job, error }, { data, error: inboxError }] = await Promise.all(
    [
      supabase
        .from("import_jobs")
        .select("id, source, status, counts, created_at")
        .eq("id", jobId)
        .eq("kind", "inbox")
        .in("status", ["queued", "running", "review", "done"])
        .maybeSingle(),
      supabase.rpc("import_inbox", { p_job_id: jobId }),
    ]
  );
  fail("load the import", error);
  fail("load what the import found", inboxError);
  if (!job) return null;

  type Sent = Omit<InboxBundle, "run"> & { run: Partial<HistoryRow>[] | null };
  const inbox = data as unknown as Pick<Inbox, "tally" | "added" | "follow"> & {
    bundles: Sent[];
  };
  return {
    jobId: job.id,
    source: job.source,
    status: job.status,
    createdAt: job.created_at,
    counts: job.counts as unknown as InboxCounts,
    ...inbox,
    bundles: inbox.bundles.map((bundle) => ({
      ...bundle,
      run: bundle.run && runLengths(bundle.run as HistoryRow[]),
    })),
  };
}

const COLUMNS =
  "id, title, type, season, episode, episode_title, year, watched_on, entity_type, entity_id";

/**
 * The rows of one bundle, oldest first. For null, those that were in the
 * library already.
 */
async function readRows(
  supabase: Client,
  jobId: number,
  bundle: string | string[] | null
) {
  const read = (from: number) =>
    (bundle === null
      ? // The view's columns are these, but nullable to the types.
        (supabase
          .from("import_rows")
          .select(COLUMNS)
          .eq("status", "seen") as unknown as ReturnType<typeof ofBundle>)
      : ofBundle(bundle)
    )
      .eq("job_id", jobId)
      .order("position")
      .range(from, from + PAGE - 1);
  const ofBundle = (ids: string | string[]) =>
    supabase.from("import_waiting").select(COLUMNS).in("bundle", [ids].flat());

  const rows: NonNullable<Awaited<ReturnType<typeof read>>["data"]> = [];
  for (;;) {
    const { data, error } = await read(rows.length);
    fail("load the rows", error);
    rows.push(...data!);
    if (data!.length < PAGE) return rows;
  }
}

/**
 * What is settled together when a bundle is said to be a show: its rows, and
 * those already known to be of that show. A file can have it by two names.
 */
export const readShowRows = (
  supabase: Client,
  jobId: number,
  bundle: string,
  seriesId: number
) => readRows(supabase, jobId, [bundle, `show-${seriesId}`]);

/** The same, as the matcher takes them. */
const toHistory = (rows: Awaited<ReturnType<typeof readRows>>): HistoryRow[] =>
  rows.map((row) => ({
    id: row.id!,
    title: row.title ?? "",
    type: row.type as HistoryRow["type"],
    season: row.season,
    episode: row.episode,
    episodeTitle: row.episode_title,
    year: row.year,
    watchedOn: row.watched_on,
  }));

/** What a bundle holds. Null for what was in the library already, of any show. */
export async function readLines(
  supabase: Client,
  jobId: number,
  bundle: string | null
): Promise<InboxLine[]> {
  const rows = await readRows(supabase, jobId, bundle);
  const names = new Map<string, string>();
  const ids = (type: string) => [
    ...new Set(
      rows.filter((r) => r.entity_type === type).map((r) => r.entity_id!)
    ),
  ];

  const episodes = ids("episode");
  for (let i = 0; i < episodes.length; i += IDS) {
    const { data, error } = await supabase
      .from("episodes")
      .select("id, season_number, number, name, series(name)")
      .in("id", episodes.slice(i, i + IDS));
    fail("load the episodes", error);
    for (const e of data!) {
      const code = `S${e.season_number} E${e.number}`;
      const parts = [bundle === null && e.series.name, code, e.name];
      names.set(`episode-${e.id}`, parts.filter(Boolean).join(" · "));
    }
  }
  const films = ids("movie");
  for (let i = 0; i < films.length; i += IDS) {
    const { data, error } = await supabase
      .from("movies")
      .select("id, name, released")
      .in("id", films.slice(i, i + IDS));
    fail("load the films", error);
    for (const m of data!)
      names.set(
        `movie-${m.id}`,
        m.released ? `${m.name}, ${m.released.slice(0, 4)}` : m.name
      );
  }

  return rows.map((row) => ({
    id: row.id!,
    title: row.title ?? "",
    watchedOn: row.watched_on,
    matched: names.get(`${row.entity_type}-${row.entity_id}`) ?? null,
  }));
}

/**
 * The lines the user's AI agent can help with: those we only guessed at or
 * didn't find. Not those without a name, which only the user can know.
 */
export async function readOpenLines(
  supabase: Client,
  jobId: number
): Promise<OpenLine[]> {
  const read = (from: number) =>
    supabase
      .from("import_waiting")
      .select(
        "id, title, type, season, episode, episode_title, year, watched_on"
      )
      .eq("job_id", jobId)
      .in("match", ["check", "not-found"])
      .not("bundle", "like", "agent-%")
      .order("position")
      .range(from, from + PAGE - 1);
  const lines: OpenLine[] = [];
  for (;;) {
    const { data, error } = await read(lines.length);
    fail("load the open lines", error);
    lines.push(
      ...data!.map((row) => ({
        line: row.id!,
        title: row.title ?? "",
        type: row.type,
        season: row.season,
        episode: row.episode,
        episodeTitle: row.episode_title,
        year: row.year,
        watchedOn: row.watched_on,
      }))
    );
    if (data!.length < PAGE) return lines;
  }
}

/** A show's episodes in order, specials first. */
async function readEpisodes(supabase: Client, seriesId: number) {
  const read = (from: number) =>
    supabase
      .from("episodes")
      .select("id, season:season_number, number, name")
      .eq("series_id", seriesId)
      .order("season_number")
      .order("number")
      .range(from, from + PAGE - 1);
  const episodes: NonNullable<Awaited<ReturnType<typeof read>>["data"]> = [];
  for (;;) {
    const { data, error } = await read(episodes.length);
    fail("load the episodes", error);
    episodes.push(...data!);
    if (data!.length < PAGE) return episodes;
  }
}

/** What a bundle's rows are, given that they are all of one show. */
async function matchToShow(
  supabase: Client,
  rows: HistoryRow[],
  seriesId: number
) {
  const { data: external, error } = await supabase
    .from("external_ids")
    .select("provider_id")
    .eq("entity_type", "series")
    .eq("entity_id", seriesId)
    .eq("provider", "tvdb")
    .single();
  fail("look the show up", error);

  await ensureSeriesIngested(seriesId);
  const titles = createTitleSource(
    getMetadataProvider(),
    languagesOf(rows),
    () => Infinity
  );
  // Whatever the file calls it, it is this one.
  const only: TitleSource = {
    findShows: async (query) => [
      {
        id: external!.provider_id,
        name: query,
        originalName: null,
        year: null,
        names: [],
        aliases: [],
      },
    ],
    findMovies: async () => [],
    getEpisodes: titles.getEpisodes,
  };
  return matchGroup(rows, only);
}

/**
 * All of a bundle's rows (readShowRows) beside the episodes of the show they are said to be,
 * with those we could place ourselves filled in. Null if there is no such show.
 */
export async function readShow(
  supabase: Client,
  jobId: number,
  bundle: string,
  seriesId: number
): Promise<ShowChoice | null> {
  const stored = await readShowRows(supabase, jobId, bundle, seriesId);
  const rows = toHistory(stored);
  const matches = await matchToShow(supabase, rows, seriesId);
  // Those are stored by now, if they weren't.
  const [{ data: show, error }, episodes] = await Promise.all([
    supabase.from("series").select("id, name").eq("id", seriesId).maybeSingle(),
    readEpisodes(supabase, seriesId),
  ]);
  fail("load the show", error);
  if (!show) return null;

  const own = new Set(rows.map((row) => row.id));
  const taken = new Set<number>();
  for (let from = 0; ; from += PAGE) {
    const { data, error: takenError } = await supabase
      .from("import_rows")
      .select("id, entity_id")
      .eq("job_id", jobId)
      .eq("series_id", seriesId)
      .eq("entity_type", "episode")
      .in("status", ["waiting", "added", "seen"])
      .order("id")
      .range(from, from + PAGE - 1);
    fail("load what the import has of the show", takenError);
    for (const row of data!) if (!own.has(row.id)) taken.add(row.entity_id!);
    if (data!.length < PAGE) break;
  }

  const placed = new Map(
    matches.map((match) => [
      match.row.id,
      match.kind === "episode" ? episodeKey(match) : null,
    ])
  );
  // The first match had all of the show's rows to go by, so it knew better.
  const ofShow = new Map(episodes.map((e) => [e.id, episodeKey(e)]));
  for (const row of stored) {
    const key =
      row.entity_type === "episode" ? ofShow.get(row.entity_id!) : undefined;
    if (key) placed.set(row.id!, key);
  }
  const known = new Set(ofShow.values());
  return {
    show,
    lines: rows.map((row) => {
      const key = placed.get(row.id) ?? null;
      return {
        id: row.id,
        title: [row.title, row.episodeTitle].filter(Boolean).join(": "),
        watchedOn: row.watchedOn,
        season: seasonOf(row),
        episode: key !== null && known.has(key) ? key : null,
      };
    }),
    episodes: [
      ...episodes.filter((e) => e.season > 0),
      ...episodes.filter((e) => e.season === 0),
    ].map(({ id, season, number, name }) => ({
      key: episodeKey({ season, number }),
      season,
      number,
      name,
      taken: taken.has(id),
    })),
  };
}

/** The rows of a run without a name that fit a show, or null if none do. */
export async function fitRun(
  supabase: Client,
  jobId: number,
  bundle: string,
  seriesId: number
) {
  const rows = toHistory(await readRows(supabase, jobId, bundle));
  await ensureSeriesIngested(seriesId);

  const episodes = await readEpisodes(supabase, seriesId);
  const fitting = assignRun(
    rows,
    episodes.map(({ season, number }) => ({
      season,
      number,
      aired: null,
      names: [],
    }))
  );
  return fitting && { rows: fitting, of: rows.length };
}
