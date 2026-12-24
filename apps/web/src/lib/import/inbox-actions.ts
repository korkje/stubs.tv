"use server";

// Imports from anywhere (docs/plans/import-inbox.md): starting one, answering
// what it found, and undoing it. The queue is written through the service role
// (ADR-0022), so each function here is given the caller's own id, and checks it.

import { createServiceClient } from "@/lib/supabase/service";
import { requireWriteAccess } from "@/lib/plan";
import { kickImportWorker } from "./kick";
import { releaseImport, reserveImport, type ImportRefused } from "./reserve";
import { checkRows, checkSource, queueRows, type SentRow } from "./rows";
import type { InboxCounts } from "./types";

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

function checkIds(ids: unknown): number[] | undefined {
  if (ids === null) return undefined;
  if (!Array.isArray(ids) || !ids.every((id) => Number.isSafeInteger(id)))
    throw new Error("Invalid rows");
  return ids;
}

/**
 * Adds rows to the library, or everything we are sure of for null. Returns how
 * many titles were new to it.
 */
export async function addImportRows(
  jobId: number,
  rowIds: number[] | null
): Promise<number> {
  const { userId } = await requireWriteAccess();
  const { data, error } = await createServiceClient().rpc("import_add_rows", {
    p_user_id: userId,
    p_job_id: jobId,
    p_row_ids: checkIds(rowIds),
  });
  fail("add the titles", error);
  return data ?? 0;
}

/** Leaves rows out, or everything still waiting for null. */
export async function dropImportRows(
  jobId: number,
  rowIds: number[] | null
): Promise<number> {
  const { userId } = await requireWriteAccess();
  const { data, error } = await createServiceClient().rpc("import_drop_rows", {
    p_user_id: userId,
    p_job_id: jobId,
    p_row_ids: checkIds(rowIds),
  });
  fail("leave the titles out", error);
  return data ?? 0;
}

/** Removes exactly what an import added. False if it can't be undone now. */
export async function undoImport(jobId: number): Promise<boolean> {
  const { userId } = await requireWriteAccess();
  const { data, error } = await createServiceClient().rpc("import_undo", {
    p_user_id: userId,
    p_job_id: jobId,
  });
  fail("undo the import", error);
  return data ?? false;
}
