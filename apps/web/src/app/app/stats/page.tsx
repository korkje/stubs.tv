import Link from "next/link";
import { Button, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { AnimatedRows } from "@/components/library/AnimatedRows";
import { Poster } from "@/components/Poster";
import { EraHeatmap } from "@/components/stats/EraHeatmap";
import { ScrollIntoView } from "@/components/stats/ScrollIntoView";
import { StatsFadeIn } from "@/components/stats/StatsFadeIn";
import { StatsHeader } from "@/components/stats/StatsHeader";
import { formatRuntime } from "@/lib/format";
import { titlePath } from "@/lib/metadata/ingest";
import {
  eraHref,
  eraLabel,
  parseEra,
  type EraSelection,
} from "@/lib/stats/eras";
import { createClient } from "@/lib/supabase/server";

/** Titles listed before "Show all". */
const TITLES = 30;

/**
 * Watch time by genre and release decade. What is picked lives in the URL, so
 * opening a title and going back returns to the same list.
 */
export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{
    genre?: string | string[];
    decade?: string | string[];
    all?: string;
  }>;
}) {
  const params = await searchParams;
  const selection = parseEra(params);
  const picked = selection.genre !== null || selection.decade !== null;

  const supabase = await createClient();
  const { data: cells, error } = await supabase.rpc("release_eras");
  if (error) throw new Error(`Could not load the stats: ${error.message}`);

  return (
    <Container size="3" px="4">
      <StatsFadeIn>
      <Flex direction="column" gap="5">
        <StatsHeader empty={cells.length === 0} />

        {cells.length === 0 ? (
          <Flex direction="column" align="start" gap="3">
            <Text color="gray">
              Nothing here yet. It fills in as you mark things as seen.
            </Text>
            <Button asChild>
              <Link href="?search=">Search movies and TV shows</Link>
            </Button>
          </Flex>
        ) : (
          <EraHeatmap cells={cells} selection={selection} arrive />
        )}

        {picked && <Titles selection={selection} all={params.all === "1"} />}
      </Flex>
      </StatsFadeIn>
    </Container>
  );
}

async function Titles({
  selection,
  all,
}: {
  selection: EraSelection;
  all: boolean;
}) {
  const supabase = await createClient();
  const { data: titles, error } = await supabase.rpc("release_era_titles", {
    p_genre: selection.genre ?? undefined,
    p_decade: selection.decade ?? undefined,
  });
  if (error) throw new Error(`Could not load the titles: ${error.message}`);

  const label = eraLabel(selection);
  const total = titles.reduce((sum, title) => sum + title.minutes, 0);
  const shown = all ? titles : titles.slice(0, TITLES);

  return (
    <section aria-label={label}>
      <ScrollIntoView label={label}>
        <Flex align="baseline" justify="between" gap="3">
          <Heading as="h2" size="4">
            {label}
          </Heading>
          <Text size="2" color="gray" style={{ whiteSpace: "nowrap" }}>
            {formatRuntime(total)}
          </Text>
        </Flex>
      </ScrollIntoView>
      {titles.length === 0 && (
        <Text as="p" size="2" color="gray" mt="2">
          Nothing you have seen is in here.
        </Text>
      )}
      {/* Another square is another cut of the same titles, as a filter in the
          library is, so the list animates the difference. */}
      <AnimatedRows
        gap="0"
        rows={shown.map((title) => ({
          id: `${title.kind}-${title.title_id}`,
          node: (
            <Link
              href={titlePath(
                title.kind === "movie" ? "movie" : "series",
                title.title_id
              )}
              className="title-row"
            >
              <Poster url={title.poster_url} alt="" width={36} />
              <Flex direction="column" flexGrow="1" minWidth="0">
                <Text size="2" weight="medium">
                  {title.name}
                </Text>
                <Text size="1" color="gray">
                  {title.kind === "movie"
                    ? "Movie"
                    : `${title.episodes} ${title.episodes === 1 ? "episode" : "episodes"}`}
                </Text>
              </Flex>
              <Text size="2" color="gray" style={{ whiteSpace: "nowrap" }}>
                {formatRuntime(title.minutes)}
              </Text>
            </Link>
          ),
        }))}
      />
      {shown.length < titles.length && (
        <Button asChild variant="soft" color="gray" mt="4">
          <Link href={`${eraHref(selection)}&all=1`} scroll={false}>
            Show all {titles.length} titles
          </Link>
        </Button>
      )}
    </section>
  );
}
