import "server-only";

import type { Json } from "@stubs/db";
import type { createServiceClient } from "@/lib/supabase/service";
import { DAY_MS, MAX_PER_DAY, preparingCutoff } from "./limits";

type Service = ReturnType<typeof createServiceClient>;

function fail(context: string, error: { message: string } | null): void {
  if (error) throw new Error(`Could not ${context}: ${error.message}`);
}

/** Said in a result, not thrown: production strips an action's errors. */
export interface ImportRefused {
  refused: string;
}

/**
 * Takes the account's one import slot, or says why it can't (ADR-0028). The
 * unique index on open jobs is what settles two attempts at once.
 */
export async function reserveImport(
  service: Service,
  userId: string,
  job: {
    kind: "tvtime" | "inbox";
    source: string;
    counts: Json;
    reported?: Json;
    report?: Json;
    add_sure?: boolean;
    email_when_done: boolean;
  }
): Promise<{ jobId: number } | ImportRefused> {
  const { data: expired, error: expireError } = await service
    .from("import_jobs")
    .update({ status: "failed", finished_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("status", "preparing")
    .lt("created_at", preparingCutoff())
    .select("id");
  fail("clear an abandoned import", expireError);
  for (const { id } of expired ?? []) await forgetRows(service, id);

  const { count, error: countError } = await service
    .from("import_jobs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gt("created_at", new Date(Date.now() - DAY_MS).toISOString());
  fail("count the recent imports", countError);
  if ((count ?? 0) >= MAX_PER_DAY) {
    return {
      refused: `You can start ${MAX_PER_DAY} imports a day, and you have. Try again tomorrow.`,
    };
  }

  const { data, error } = await service
    .from("import_jobs")
    .insert({ user_id: userId, status: "preparing", ...job })
    .select("id")
    .single();
  if (error?.code === "23505") {
    return {
      refused:
        "An import is already in progress — let it finish before starting another.",
    };
  }
  fail("create the import job", error);
  return { jobId: data!.id };
}

/**
 * Lets go of a reservation, or the account couldn't try again until it
 * expires. Everything written so far is safe to write again.
 */
export async function releaseImport(
  service: Service,
  jobId: number
): Promise<void> {
  const { error } = await service
    .from("import_jobs")
    .update({ status: "failed", finished_at: new Date().toISOString() })
    .eq("id", jobId);
  if (error) console.error(`Import ${jobId} not released: ${error.message}`);
  try {
    await forgetRows(service, jobId);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
  }
}

/** A failed import's rows would pass for ones already sent. */
async function forgetRows(service: Service, jobId: number): Promise<void> {
  const { error } = await service
    .from("import_rows")
    .delete()
    .eq("job_id", jobId);
  fail(`clear the rows of import ${jobId}`, error);
}
