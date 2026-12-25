import Link from "next/link";
import { notFound } from "next/navigation";
import { Box, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { ChevronLeftIcon } from "@radix-ui/react-icons";
import { FadeIn } from "@/components/FadeIn";
import { ImportInbox } from "@/components/import/ImportInbox";
import { ImportProgress } from "@/components/import/ImportProgress";
import { TvTimeSummary } from "@/components/import/TvTimeSummary";
import { UndoImport } from "@/components/import/UndoImport";
import { formatDay } from "@/lib/format";
import { getImportStatus } from "@/lib/import/actions";
import { readInbox } from "@/lib/import/inbox";
import { createClient } from "@/lib/supabase/server";

/** One import: its inbox, or how it went for a TV Time one. */
export default async function ImportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const jobId = Number((await params).id);
  if (!Number.isSafeInteger(jobId)) notFound();

  const supabase = await createClient();
  const [inbox, { data: profile }, { data: job, error }] = await Promise.all([
    readInbox(supabase, jobId),
    supabase.from("profiles").select("timezone").maybeSingle(),
    supabase
      .from("import_jobs")
      .select("email_when_done")
      .eq("id", jobId)
      .maybeSingle(),
  ]);
  if (error) throw new Error(`Could not load the import: ${error.message}`);
  const willEmail = job?.email_when_done ?? false;
  const timeZone = profile?.timezone ?? null;

  return (
    <Container size="3" px="4">
      <FadeIn>
        <Box mb="3">
          <Text asChild size="2" color="gray">
            <Link href="/app/import" className="back-link">
              <ChevronLeftIcon aria-hidden />
              Imports
            </Link>
          </Text>
        </Box>
        {inbox ? (
          <ImportInbox
            initial={inbox}
            timeZone={timeZone}
            willEmail={willEmail}
          />
        ) : (
          <TvTimeImport
            jobId={jobId}
            timeZone={timeZone}
            willEmail={willEmail}
          />
        )}
      </FadeIn>
    </Container>
  );
}

async function TvTimeImport({
  jobId,
  timeZone,
  willEmail,
}: {
  jobId: number;
  timeZone: string | null;
  willEmail: boolean;
}) {
  const supabase = await createClient();
  const [status, { count: added, error }] = await Promise.all([
    getImportStatus(jobId),
    // None for one from before imports could be undone.
    supabase
      .from("watches")
      .select("id", { count: "exact", head: true })
      .eq("import_job_id", jobId),
  ]);
  if (error)
    throw new Error(`Could not count what was added: ${error.message}`);
  if (!status || status.status === "failed") notFound();
  const done = status.status === "done";

  return (
    <Flex direction="column" gap="5">
      <Flex justify="between" align="start" gap="4" wrap="wrap">
        <Box>
          <Heading size="6">TV Time</Heading>
          <Text as="p" size="2" color="gray" mt="1">
            Imported {formatDay(status.createdAt, timeZone)}
          </Text>
        </Box>
        {done && (added ?? 0) > 0 && (
          <UndoImport jobId={jobId} added={added!} />
        )}
      </Flex>
      <ImportProgress initial={status} willEmail={willEmail} />
      {done && <TvTimeSummary jobId={jobId} />}
    </Flex>
  );
}
