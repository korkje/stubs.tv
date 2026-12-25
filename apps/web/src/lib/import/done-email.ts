import "server-only";

import { canEmail, sendEmail } from "@/lib/email";
import type { createServiceClient } from "@/lib/supabase/service";
import { doneEmail, type DoneNumbers } from "./done-text";
import { DAY_MS } from "./limits";
import { sourceName } from "./source-name";

type Service = ReturnType<typeof createServiceClient>;

/** Emails per run of the worker. The rest go out with the next. */
const PER_RUN = 20;
/** An email that couldn't be sent for this long is no longer news. */
const GIVE_UP_MS = 2 * DAY_MS;

function check(context: string, error: { message: string } | null): void {
  if (error)
    throw new Error(`Import email failed (${context}): ${error.message}`);
}

/**
 * Sends the emails asked for about imports whose matching has ended, in this
 * run or in one that was cut off (ADR-0030). Each is claimed first: better no
 * email than two.
 */
export async function sendDoneEmails(service: Service): Promise<number> {
  if (!canEmail()) return 0;
  const { data: jobs, error } = await service
    .from("import_jobs")
    .select("id, kind, source, user_id")
    .eq("email_when_done", true)
    .in("status", ["review", "done"])
    .gt("created_at", new Date(Date.now() - GIVE_UP_MS).toISOString())
    .order("created_at", { ascending: true })
    .limit(PER_RUN);
  check("find the finished imports", error);

  let sent = 0;
  for (const job of jobs!) {
    const [numbers, { data: account, error: userError }] = await Promise.all([
      count(service, job.id, job.kind),
      service.auth.admin.getUserById(job.user_id),
    ]);
    check("find the address", userError);
    if (!(await setAsked(service, job.id, false))) continue;
    const to = account.user?.email;
    if (!to) continue;

    const result = await sendEmail(to, (site) =>
      doneEmail(
        sourceName(job.source),
        numbers,
        new URL(`/app/import/${job.id}`, site).href
      )
    );
    if (result === "sent") sent++;
    // Most likely a limit, which the next one would run into as well.
    if (result === "later") {
      await setAsked(service, job.id, true);
      break;
    }
  }
  return sent;
}

/** False if another run got there first. */
async function setAsked(
  service: Service,
  jobId: number,
  asked: boolean
): Promise<boolean> {
  const { data, error } = await service
    .from("import_jobs")
    .update({ email_when_done: asked })
    .eq("id", jobId)
    .eq("email_when_done", !asked)
    .select("id");
  check("claim the email", error);
  return data!.length > 0;
}

async function count(
  service: Service,
  jobId: number,
  kind: string
): Promise<DoneNumbers> {
  const head = { count: "exact", head: true } as const;
  const waiting = () =>
    service
      .from("import_rows")
      .select("id", head)
      .eq("job_id", jobId)
      .eq("status", "waiting");
  const [added, ready, all] = await Promise.all([
    service.from("watches").select("id", head).eq("import_job_id", jobId),
    waiting().eq("match", "sure"),
    // Films TV Time named without an id, which are picked by hand.
    kind === "tvtime"
      ? service
          .from("import_movie_intents")
          .select("id", head)
          .eq("job_id", jobId)
          .eq("status", "unmatched")
      : waiting(),
  ]);
  check("count what was added", added.error);
  check("count what is ready", ready.error);
  check("count what waits", all.error);
  const sure = ready.count ?? 0;
  return {
    added: added.count ?? 0,
    ready: sure,
    open: (all.count ?? 0) - sure,
  };
}
