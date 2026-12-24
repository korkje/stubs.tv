import Link from "next/link";
import { Box, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { ChevronRightIcon } from "@radix-ui/react-icons";
import { FadeIn } from "@/components/FadeIn";
import { TvTimeImporter } from "@/components/import/TvTimeImporter";
import { formatDay } from "@/lib/format";
import { count, number } from "@/lib/import/inbox-text";
import { sourceName } from "@/lib/import/source-name";
import type { ImportCounts, InboxCounts } from "@/lib/import/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Everything that was imported, and where to import more. New signups land
 * here from the public /import/tv-time page (?next=/app/import).
 */
export default async function ImportsPage() {
  const supabase = await createClient();
  const [{ data: imports, error }, { data: profile }] = await Promise.all([
    supabase.rpc("import_overview"),
    supabase.from("profiles").select("timezone").maybeSingle(),
  ]);
  if (error) throw new Error(`Could not load the imports: ${error.message}`);
  // TV Time's has nothing to answer, and one is open at a time.
  const open = imports.some((i) => ["queued", "running"].includes(i.status));

  return (
    <Container size="3" px="4">
      <FadeIn>
        <Flex direction="column" gap="6">
          <Heading size="6">Imports</Heading>

          {imports.length > 0 && (
            <Box>
              {imports.map((job) => {
                const { text, waits } = outcome(job);
                const body = (
                  <Flex align="center" gap="3" flexGrow="1">
                    <Box flexGrow="1" minWidth="0">
                      <Text as="div" size="3" weight="medium">
                        {sourceName(job.source)}
                      </Text>
                      <Text as="div" size="2" color="gray">
                        {formatDay(job.created_at, profile?.timezone)}
                      </Text>
                    </Box>
                    <Text
                      size="2"
                      color={waits ? "amber" : "gray"}
                      align="right"
                    >
                      {text}
                    </Text>
                    {job.status !== "undone" && (
                      <ChevronRightIcon
                        aria-hidden
                        className="import-chevron"
                      />
                    )}
                  </Flex>
                );
                return job.status === "undone" ? (
                  <div key={job.id} className="import-row">
                    {body}
                  </div>
                ) : (
                  <Link
                    key={job.id}
                    href={`/app/import/${job.id}`}
                    className="import-row"
                  >
                    {body}
                  </Link>
                );
              })}
            </Box>
          )}

          <Box>
            <Heading as="h2" size="4" mb="1">
              Import from TV Time
            </Heading>
            {open ? (
              <Text as="p" size="2" color="gray">
                One import runs at a time. You can start another when the one
                above is ready.
              </Text>
            ) : (
              <>
                <Text as="p" size="2" color="gray" mb="4">
                  Importing the same file again is safe. Nothing is counted
                  twice, and what you have marked here keeps its date.
                </Text>
                <TvTimeImporter mode="app" />
              </>
            )}
          </Box>
        </Flex>
      </FadeIn>
    </Container>
  );
}

function outcome(job: {
  kind: string;
  status: string;
  counts: unknown;
  added: number;
  waiting: number;
}): { text: string; waits?: boolean } {
  if (job.status === "undone") return { text: "Undone" };
  if (job.status === "queued" || job.status === "running")
    return { text: "Looking up titles…" };
  if (job.kind === "tvtime") {
    const { episodes, movies } = job.counts as ImportCounts;
    return {
      text: [
        episodes > 0 && count(episodes, "episode"),
        movies > 0 && count(movies, "movie"),
      ]
        .filter(Boolean)
        .join(", "),
    };
  }
  if (job.status === "review")
    return { text: `${number(job.waiting)} waiting for you`, waits: true };
  if (job.added === 0 && (job.counts as InboxCounts).rows === 0)
    return { text: "Nothing new" };
  return { text: `${number(job.added)} added` };
}
