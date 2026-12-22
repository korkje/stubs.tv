"use client";

import { useState } from "react";
import Link from "next/link";
import { Box, Card, Flex, Text } from "@radix-ui/themes";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import { Collapse } from "@/components/Collapse";
import { Poster } from "@/components/Poster";
import { ScrambleReveal } from "@/components/ScrambleReveal";
import { formatRuntime } from "@/lib/format";
import { setEpisodesSeen } from "@/lib/tracking/actions";
import type { UpNextEpisode } from "@/lib/up-next/actions";
import { SeenToggle, episodeCode, saveEpisode } from "./UpNextRow";

/**
 * Several episodes of one season that came out on the same day, as one card
 * shaped like UpNextRow. It opens into its episodes, and the eye on the card
 * marks all of them.
 */
export function UpNextGroup({
  episodes,
  aired,
  synopsisMode,
}: {
  episodes: UpNextEpisode[];
  aired: boolean;
  synopsisMode: string;
}) {
  const [open, setOpen] = useState(false);
  // Only what was toggled here; the rest is as the rows arrived.
  const [toggled, setToggled] = useState<ReadonlyMap<number, boolean>>(
    new Map()
  );
  const isSeen = (episode: UpNextEpisode) =>
    toggled.get(episode.episode_id) ?? episode.watched;
  const toggle = (rows: { id: number; seen: boolean }[]) =>
    setToggled(
      (map) =>
        new Map([...map, ...rows.map((row) => [row.id, row.seen] as const)])
    );

  const first = episodes[0];
  const season =
    first.season_number === 0 ? "Specials" : `Season ${first.season_number}`;
  const seenCount = episodes.filter(isSeen).length;
  const allSeen = seenCount === episodes.length;
  const minutes = episodes.reduce(
    (sum, episode) => sum + (episode.runtime_min ?? 0),
    0
  );

  // The eye marks what is left, and unmarks only when nothing is.
  const targets = allSeen
    ? episodes
    : episodes.filter((episode) => !isSeen(episode));

  return (
    <Card>
      <Flex gap="2" align="start">
        <button
          type="button"
          className="card-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Poster url={first.poster_url} alt="" width={56} />
          <Flex direction="column" gap="1" flexGrow="1" minWidth="0">
            <Text weight="bold" size="3">
              {first.series_name}
            </Text>
            <Text size="2">
              {season}, {episodes.length} episodes
            </Text>
            <Text size="1" color="gray">
              {seenCount > 0 && !allSeen
                ? `${seenCount} of ${episodes.length} seen`
                : minutes > 0
                  ? formatRuntime(minutes)
                  : null}
            </Text>
            <Flex align="center" gap="1" asChild>
              <Text size="1" color="gray">
                {open ? "Hide episodes" : "Show episodes"}
                <ChevronDownIcon className="card-toggle-chevron" aria-hidden />
              </Text>
            </Flex>
          </Flex>
        </button>
        {aired && (
          <Flex align="center" flexShrink="0" height="var(--line-height-3)">
            <SeenToggle
              label={`${first.series_name} ${season}, ${episodes.length} episodes`}
              seen={allSeen}
              onChange={(seen) =>
                toggle(
                  targets.map((episode) => ({ id: episode.episode_id, seen }))
                )
              }
              save={(seen) =>
                setEpisodesSeen(
                  targets.map((episode) => episode.episode_id),
                  seen,
                  "/app/library"
                )
              }
            />
          </Flex>
        )}
      </Flex>

      <Collapse>
        {open && (
          <Box pt="3">
            {episodes.map((episode) => {
              const code = episodeCode(episode);
              const seen = isSeen(episode);
              return (
                <Flex
                  key={episode.episode_id}
                  gap="3"
                  py="3"
                  align="start"
                  style={{ borderTop: "1px solid var(--gray-a4)" }}
                >
                  <Box asChild flexGrow="1" minWidth="0">
                    <Link
                      href={`/app/series/${episode.series_id}?season=${episode.season_number}`}
                      style={{ color: "inherit", textDecoration: "none" }}
                    >
                      <Flex align="baseline" gap="2">
                        <Text
                          size="1"
                          color="gray"
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {code}
                        </Text>
                        <Text size="2">
                          {episode.episode_name ?? "Untitled"}
                        </Text>
                      </Flex>
                      {episode.overview && synopsisMode === "show" && (
                        <Text
                          as="div"
                          size="1"
                          color="gray"
                          mt="1"
                          className="clamp-2-lines"
                        >
                          {episode.overview}
                        </Text>
                      )}
                      {episode.overview && synopsisMode === "scramble" && (
                        <ScrambleReveal
                          text={episode.overview}
                          revealed={seen}
                        />
                      )}
                    </Link>
                  </Box>
                  {aired && (
                    <Flex
                      align="center"
                      flexShrink="0"
                      height="var(--line-height-2)"
                    >
                      <SeenToggle
                        label={`${episode.series_name} ${code}`}
                        seen={seen}
                        onChange={(next) =>
                          toggle([{ id: episode.episode_id, seen: next }])
                        }
                        save={saveEpisode(episode.episode_id)}
                      />
                    </Flex>
                  )}
                </Flex>
              );
            })}
          </Box>
        )}
      </Collapse>
    </Card>
  );
}
