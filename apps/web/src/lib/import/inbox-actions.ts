"use server";

// Imports from anywhere (docs/plans/import-inbox.md): starting one, answering
// what it found, and undoing it. The queue is written through the service role
// (ADR-0022), so each function here is given the caller's own id, and checks it.

import { revalidatePath } from "next/cache";
import { mayCallProvider } from "@/lib/account-limits";
import { ensureMovieIngested } from "@/lib/metadata/ingest";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { requireWriteAccess } from "@/lib/plan";
import {
  fitRun,
  readInbox,
  readLines,
  readOpenLines,
  readShow,
  readShowRows,
} from "./inbox";
import { kickImportWorker } from "./kick";
import { MAX_ANSWER_ROUNDS } from "./limits";
import { releaseImport, reserveImport, type ImportRefused } from "./reserve";
import {
  checkRows,
  checkSource,
  queueAnswers,
  queueRows,
  type SentRow,
} from "./rows";
import type {
  Inbox,
  InboxCounts,
  InboxLine,
  OpenLine,
  ShowChoice,
} from "./types";

function fail(context: string, error: { message: string } | null): void {
  if (error) throw new Error(`Could not ${context}: ${error.message}`);
}

/** Rows per insert. The API answers with at most this many as well. */
const CHUNK = 1_000;

export interface InboxStarted {
  jobId: number;
  /** Rows that are new to us. */
  rows: number;
  /** Rows sent before, which are left as they were. */
  repeats: number;
}

export async function startInboxImport(input: {
  source: string;
  rows: SentRow[];
  /** Add what we are sure of without asking. */
  addSure: boolean;
  /** Send one email when it is done (ADR-0030). */
  emailMe: boolean;
}): Promise<InboxStarted | ImportRefused> {
  const { userId } = await requireWriteAccess();
  const source = checkSource(input.source);
  const queued = queueRows(checkRows(input.rows), source, userId);
  const service = createServiceClient();

  const counts: InboxCounts = { rows: 0, repeats: 0 };
  const reserved = await reserveImport(service, userId, {
    kind: "inbox",
    source,
    counts: { ...counts },
    add_sure: input.addSure === true,
    email_when_done: input.emailMe === true,
  });
  if ("refused" in reserved) return reserved;
  const { jobId } = reserved;

  try {
    for (let i = 0; i < queued.length; i += CHUNK) {
      const { data, error } = await service
        .from("import_rows")
        .upsert(
          queued
            .slice(i, i + CHUNK)
            .map((row) => ({ ...row, job_id: jobId, user_id: userId })),
          { onConflict: "user_id,fingerprint", ignoreDuplicates: true }
        )
        .select("id");
      fail("queue the rows", error);
      counts.rows += data!.length;
    }
    counts.repeats = queued.length - counts.rows;

    const { error } = await service
      .from("import_jobs")
      .update({ status: "queued", counts: { ...counts } })
      .eq("id", jobId);
    fail("start the import", error);
  } catch (error) {
    await releaseImport(service, jobId);
    throw error;
  }

  await kickImportWorker();
  return { jobId, ...counts };
}

/** After the library changed: other pages may be held from before. */
function refreshOthers(): void {
  // Never the page this was called from, which holds its own state (ADR-0012).
  revalidatePath("/app/library");
}

function checkIds(ids: unknown): number[] | undefined {
  if (ids === null) return undefined;
  if (!Array.isArray(ids) || !ids.every((id) => Number.isSafeInteger(id)))
    throw new Error("Invalid rows");
  return ids;
}

function checkId(id: unknown): number {
  if (!Number.isSafeInteger(id)) throw new Error("Invalid id");
  return id as number;
}

/** The inbox as it is now, while it fills up. Reads only. */
export async function getInbox(jobId: number): Promise<Inbox | null> {
  return readInbox(await createClient(), checkId(jobId));
}

/** What is in one of its bundles, or for null what we had. Reads only. */
export async function getInboxLines(
  jobId: number,
  bundle: string | null
): Promise<InboxLine[]> {
  return readLines(
    await createClient(),
    checkId(jobId),
    bundle === null ? null : String(bundle)
  );
}

// Each answer returns the inbox after it, or null if the import is gone.

/** Adds rows to the library, or everything we are sure of for null. */
export async function addImportRows(
  jobId: number,
  rowIds: number[] | null
): Promise<Inbox | null> {
  const { supabase, userId } = await requireWriteAccess();
  const { error } = await createServiceClient().rpc("import_add_rows", {
    p_user_id: userId,
    p_job_id: jobId,
    p_row_ids: checkIds(rowIds),
  });
  fail("add the titles", error);
  refreshOthers();
  return readInbox(supabase, jobId);
}

/** Leaves rows out, or everything still waiting for null. */
export async function dropImportRows(
  jobId: number,
  rowIds: number[] | null
): Promise<Inbox | null> {
  const { supabase, userId } = await requireWriteAccess();
  const { error } = await createServiceClient().rpc("import_drop_rows", {
    p_user_id: userId,
    p_job_id: jobId,
    p_row_ids: checkIds(rowIds),
  });
  fail("leave the titles out", error);
  return readInbox(supabase, jobId);
}

const TOO_MANY: ImportRefused = {
  refused: "That was a lot of shows at once. Wait a minute, then try again.",
};

/**
 * The user says which show a bundle is: its lines, beside the episodes they
 * can be. Null if the show is gone. Changes nothing in the import.
 */
export async function openShow(
  jobId: number,
  bundle: string,
  seriesId: number
): Promise<ShowChoice | null | ImportRefused> {
  const { supabase, userId } = await requireWriteAccess();
  if (!(await mayCallProvider("title", userId))) return TOO_MANY;
  return readShow(supabase, checkId(jobId), String(bundle), checkId(seriesId));
}

/**
 * Adds the lines of a bundle that the user gave an episode. The others wait
 * on, as lines of that show.
 */
export async function answerShow(
  jobId: number,
  bundle: string,
  seriesId: number,
  picks: { id: number; season: number; number: number }[]
): Promise<Inbox | null> {
  const { supabase, userId } = await requireWriteAccess();
  if (!Array.isArray(picks) || picks.length === 0)
    throw new Error("Invalid episodes");
  const picked = new Map(
    picks.map(({ id, season, number }) => [
      checkId(id),
      { season: checkId(season), number: checkId(number) },
    ])
  );
  const rows = await readShowRows(
    supabase,
    checkId(jobId),
    String(bundle),
    checkId(seriesId)
  );
  const { error } = await createServiceClient().rpc("import_answer_rows", {
    p_user_id: userId,
    p_job_id: jobId,
    p_rows: rows.map(({ id }) => ({
      id,
      seriesId,
      ...(picked.has(id!)
        ? { match: "check", ...picked.get(id!) }
        : { match: "not-found" }),
    })),
    p_add: true,
  });
  fail("add the episodes", error);
  refreshOthers();
  return readInbox(supabase, jobId);
}

/** How much of a run without a name a show explains. Changes nothing. */
export async function tryRun(
  jobId: number,
  bundle: string,
  seriesId: number
): Promise<
  { fits: number; of: number; seasons: number[] } | null | ImportRefused
> {
  const { supabase, userId } = await requireWriteAccess();
  if (!(await mayCallProvider("title", userId))) return TOO_MANY;
  const fit = await fitRun(
    supabase,
    checkId(jobId),
    String(bundle),
    checkId(seriesId)
  );
  return (
    fit && {
      fits: fit.rows.length,
      of: fit.of,
      seasons: [...new Set(fit.rows.map((row) => row.season))],
    }
  );
}

/** Adds what `tryRun` found to the library. */
export async function addRun(
  jobId: number,
  bundle: string,
  seriesId: number
): Promise<Inbox | null> {
  const { supabase, userId } = await requireWriteAccess();
  const fit = await fitRun(
    supabase,
    checkId(jobId),
    String(bundle),
    checkId(seriesId)
  );
  if (fit) {
    const { error } = await createServiceClient().rpc("import_answer_rows", {
      p_user_id: userId,
      p_job_id: jobId,
      p_rows: fit.rows.map(({ row, season, number }) => ({
        id: row.id,
        match: "check",
        why: "order",
        seriesId,
        season,
        number,
      })),
      p_add: true,
    });
    fail("add the episodes", error);
    refreshOthers();
  }
  return readInbox(supabase, jobId);
}

/** The user says which film rows are, which adds it. */
export async function pickFilm(
  jobId: number,
  rowIds: number[],
  movieId: number
): Promise<Inbox | null> {
  const { supabase, userId } = await requireWriteAccess();
  await ensureMovieIngested(checkId(movieId), () =>
    mayCallProvider("title", userId)
  );
  const { error } = await createServiceClient().rpc("import_answer_rows", {
    p_user_id: userId,
    p_job_id: checkId(jobId),
    p_rows: (checkIds(rowIds) ?? []).map((id) => ({
      id,
      match: "check",
      movieId,
    })),
    p_add: true,
  });
  fail("add the film", error);
  refreshOthers();
  return readInbox(supabase, jobId);
}

/** What the user can hand to their AI agent. Reads only. */
export async function getOpenLines(jobId: number): Promise<OpenLine[]> {
  return readOpenLines(await createClient(), checkId(jobId));
}

/**
 * Looks up what the user's AI agent said the open lines are. What holds up
 * waits for the user to agree; the rest is left as it was.
 */
export async function sendAnswers(
  jobId: number,
  answers: (Omit<SentRow, "watchedOn"> & { line: number })[]
): Promise<{ inbox: Inbox | null; taken: number } | ImportRefused> {
  const { supabase, userId } = await requireWriteAccess();
  const { data, error } = await createServiceClient().rpc(
    "import_take_answers",
    {
      p_user_id: userId,
      p_job_id: checkId(jobId),
      p_rows: queueAnswers(answers),
      p_max_rounds: MAX_ANSWER_ROUNDS,
    }
  );
  // The index that allows one open import at a time.
  if (error?.code === "23505")
    return {
      refused:
        "Another import is being looked up. Send the answers when it is done.",
    };
  fail("send the answers", error);
  // Null, though the types don't say so.
  if ((data as number | null) === null)
    return {
      refused: `This import can’t take answers now. It takes them when nothing is being looked up, and at most ${MAX_ANSWER_ROUNDS} times.`,
    };
  if (data! > 0) await kickImportWorker();
  return { inbox: await readInbox(supabase, jobId), taken: data! };
}

/** Follows the chosen shows, none included, and stops asking. */
export async function followFromImport(
  jobId: number,
  seriesIds: number[]
): Promise<Inbox | null> {
  const { supabase, userId } = await requireWriteAccess();
  const { error } = await createServiceClient().rpc("import_follow", {
    p_user_id: userId,
    p_job_id: checkId(jobId),
    p_series_ids: checkIds(seriesIds) ?? [],
  });
  fail("follow the shows", error);
  refreshOthers();
  return readInbox(supabase, jobId);
}

/** Removes exactly what an import added. False if it can't be undone now. */
export async function undoImport(jobId: number): Promise<boolean> {
  const { userId } = await requireWriteAccess();
  const { data, error } = await createServiceClient().rpc("import_undo", {
    p_user_id: userId,
    p_job_id: checkId(jobId),
  });
  fail("undo the import", error);
  refreshOthers();
  return data ?? false;
}
