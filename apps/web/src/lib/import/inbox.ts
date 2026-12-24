import "server-only";

import {
  assignRun,
  languagesOf,
  matchGroup,
  runLengths,
  type HistoryRow,
  type TitleSource,
} from "@stubs/title-match";
import { ensureSeriesIngested } from "@/lib/metadata/ingest";
import { getMetadataProvider } from "@/lib/metadata/provider";
import type { createClient } from "@/lib/supabase/server";
import { createTitleSource } from "./title-source";
import type { Inbox, InboxBundle, InboxCounts, InboxLine } from "./types";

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
  bundle: string | null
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
  const ofBundle = (id: string) =>
    supabase.from("import_waiting").select(COLUMNS).eq("bundle", id);

  const rows: NonNullable<Awaited<ReturnType<typeof read>>["data"]> = [];
  for (;;) {
    const { data, error } = await read(rows.length);
    fail("load the rows", error);
    rows.push(...data!);
    if (data!.length < PAGE) return rows;
  }
}

/** The same, as the matcher takes them. */
async function readHistory(
  supabase: Client,
  jobId: number,
  bundle: string
): Promise<HistoryRow[]> {
  return (await readRows(supabase, jobId, bundle)).map((row) => ({
    id: row.id!,
    title: row.title ?? "",
    type: row.type as HistoryRow["type"],
    season: row.season,
    episode: row.episode,
    episodeTitle: row.episode_title,
    year: row.year,
    watchedOn: row.watched_on,
  }));
}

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

/** The user said which show a bundle is. What its rows are, as stored. */
export async function matchToShow(
  supabase: Client,
  jobId: number,
  bundle: string,
  seriesId: number
) {
  const rows = await readHistory(supabase, jobId, bundle);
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
  const matches = await matchGroup(rows, only);
  return matches.map((match) => ({
    id: match.row.id,
    match:
      match.kind === "episode" ? (match.sure ? "sure" : "check") : "not-found",
    seriesId,
    ...(match.kind === "episode"
      ? { why: match.why, season: match.season, number: match.number }
      : {}),
  }));
}

/** The rows of a run without a name that fit a show, or null if none do. */
export async function fitRun(
  supabase: Client,
  jobId: number,
  bundle: string,
  seriesId: number
) {
  const rows = await readHistory(supabase, jobId, bundle);
  await ensureSeriesIngested(seriesId);

  const episodes: { season: number; number: number }[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("episodes")
      .select("season:season_number, number")
      .eq("series_id", seriesId)
      .order("season_number")
      .order("number")
      .range(episodes.length, episodes.length + PAGE - 1);
    fail("load the episodes", error);
    episodes.push(...data!);
    if (data!.length < PAGE) break;
  }

  const fitting = assignRun(
    rows,
    episodes.map((e) => ({ ...e, aired: null, names: [] }))
  );
  return fitting && { rows: fitting, of: rows.length };
}
