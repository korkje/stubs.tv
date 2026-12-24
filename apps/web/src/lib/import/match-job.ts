import "server-only";

import {
  languagesOf,
  matchGroup,
  type HistoryRow,
  type RowMatch,
} from "@stubs/title-match";
import type { TitleKind } from "@stubs/metadata";
import {
  ensureMovieIngested,
  ensureSeriesIngested,
} from "@/lib/metadata/ingest";
import { getMetadataProvider } from "@/lib/metadata/provider";
import type { createServiceClient } from "@/lib/supabase/service";
import { createTitleSource, OutOfTime } from "./title-source";

type Service = ReturnType<typeof createServiceClient>;

/** Groups matched at the same time. Nearly all of it is waiting. */
const CONCURRENT = 6;
/** How many groups to read from the queue at a time. */
const PAGE = 50;
/** Runs a group may fail in before it is left as not found. */
const MAX_ATTEMPTS = 3;
/** Films offered for one row. */
const MAX_CANDIDATES = 4;
/** What storing a title we don't hold costs in requests, for the budget. */
const INGEST_CALLS = 3;

function check(context: string, error: { message: string } | null): void {
  if (error)
    throw new Error(`Import worker failed (${context}): ${error.message}`);
}

interface Group {
  group_no: number;
  rows: HistoryRow[];
}

/**
 * Matches an import's rows, one group at a time, until they are all done or
 * this run's time or budget of requests is spent. Each group is stored whole,
 * so the next run carries on where this one stopped, and two runs at once
 * only waste requests.
 */
export async function runMatchJob(
  service: Service,
  jobId: number,
  timeLeft: () => number,
  reserveMs: number,
  budget: number
): Promise<{ jobId: number; done: boolean; groups: number; calls: number }> {
  const { error: startError } = await service
    .from("import_jobs")
    .update({ status: "running" })
    .eq("id", jobId)
    .eq("status", "queued");
  check("start the job", startError);

  let queue: Group[] = [];
  let after = -1;
  let first: number | null = null;
  let groups = 0;
  let ingestCalls = 0;
  let source: ReturnType<typeof createTitleSource> | null = null;
  const calls = () => (source?.calls() ?? 0) + ingestCalls;

  const readMore = async () => {
    const { data, error } = await service.rpc("import_next_groups", {
      p_job_id: jobId,
      p_after: after,
      p_limit: PAGE,
    });
    check("read the queue", error);
    queue = (data ?? []) as unknown as Group[];
    after = queue.at(-1)?.group_no ?? Infinity;
    first ??= queue[0]?.group_no ?? null;
  };

  const matchOne = async (group: Group) => {
    try {
      const matches = await matchGroup(group.rows, source!);
      ingestCalls += await store(service, jobId, matches);
      groups++;
    } catch (error) {
      // Running out of time is only the group's own fault if it had it all.
      if (error instanceof OutOfTime && group.group_no !== first) return;
      console.error(
        `Import job ${jobId}: group ${group.group_no} failed: ` +
          (error instanceof Error ? error.message : String(error))
      );
      const { error: failError } = await service.rpc("import_fail_group", {
        p_job_id: jobId,
        p_group_no: group.group_no,
        p_max: MAX_ATTEMPTS,
      });
      check("count a failed group", failError);
    }
  };

  const hasRoom = () => timeLeft() > reserveMs && calls() < budget;
  while (hasRoom() && Number.isFinite(after)) {
    await readMore();
    // One page says enough about the language.
    source ??= createTitleSource(
      getMetadataProvider(),
      languagesOf(queue.flatMap((group) => group.rows)),
      timeLeft
    );
    await Promise.all(
      Array.from({ length: CONCURRENT }, async () => {
        while (queue.length > 0 && hasRoom()) await matchOne(queue.shift()!);
      })
    );
  }

  // Says no by itself while something is still pending.
  const { data: done, error: endError } = await service.rpc(
    "import_end_matching",
    { p_job_id: jobId }
  );
  check("end the matching", endError);
  return { jobId, done: done ?? false, groups, calls: calls() };
}

/**
 * Turns matches into our own ids, makes sure we hold those titles, and saves
 * them. Returns roughly how many requests that took.
 */
async function store(
  service: Service,
  jobId: number,
  matches: RowMatch[]
): Promise<number> {
  const shows = new Map<string, string>();
  const known = new Map<string, string>();
  const films = new Map<string, string>();
  for (const match of matches) {
    if (match.kind === "episode") shows.set(match.show.id, match.show.name);
    else if (match.kind === "not-found" && match.show)
      known.set(match.show.id, match.show.name);
    else if (match.kind === "movie")
      for (const film of match.candidates.slice(0, MAX_CANDIDATES))
        films.set(film.id, film.name);
  }

  const entities = (kind: TitleKind, titles: Map<string, string>) =>
    [...titles].map(([id, name]) => ({
      entity_type: kind,
      provider_id: id,
      name,
    }));
  const wanted = [
    ...entities("series", new Map([...known, ...shows])),
    ...entities("movie", films),
  ];
  let ids: Record<string, number> = {};
  if (wanted.length > 0) {
    const { data, error } = await service.rpc("resolve_entities", {
      p_provider: "tvdb",
      p_entities: wanted,
    });
    check("resolve titles", error);
    ids = (data ?? {}) as Record<string, number>;
  }

  // Episodes only have ids once their show is stored; films need a year and
  // a poster to be told apart by.
  let calls = 0;
  const counted = async () => {
    calls += INGEST_CALLS;
    return true;
  };
  for (const id of shows.keys())
    await ensureSeriesIngested(ids[`series:${id}`], counted);
  for (const id of films.keys())
    await ensureMovieIngested(ids[`movie:${id}`], counted);

  const { error } = await service.rpc("import_save_matches", {
    p_job_id: jobId,
    p_rows: matches.map((match) => toSaved(match, ids)),
  });
  check("save matches", error);
  return calls;
}

function toSaved(match: RowMatch, ids: Record<string, number>) {
  const { id } = match.row;
  switch (match.kind) {
    case "episode":
      return {
        id,
        match: match.sure ? "sure" : "check",
        why: match.why,
        seriesId: ids[`series:${match.show.id}`],
        season: match.season,
        number: match.number,
      };
    case "movie": {
      const candidates = match.candidates
        .slice(0, MAX_CANDIDATES)
        .map((film) => ids[`movie:${film.id}`]);
      return {
        id,
        match: match.sure ? "sure" : "check",
        movieId: candidates[0],
        ...(candidates.length > 1 ? { candidates } : {}),
      };
    }
    case "not-found":
      return {
        id,
        match: "not-found",
        ...(match.show ? { seriesId: ids[`series:${match.show.id}`] } : {}),
      };
    case "trailer":
      return { id, match: "trailer" };
  }
}
