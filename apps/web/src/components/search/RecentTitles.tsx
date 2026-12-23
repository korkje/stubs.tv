"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { Button, Flex, Text } from "@radix-ui/themes";
import { Poster } from "@/components/Poster";
import { SiteFooter } from "@/components/SiteFooter";
import {
  clearRecentTitles,
  parseRecentTitles,
  readRecentTitles,
  rememberTitle,
  subscribeRecentTitles,
} from "@/lib/recent-titles";

/** The search layer before anything is searched for. */
export function RecentTitles() {
  // null until hydrated: the server cannot know, and guessing "none" would
  // flash the hint below at everyone who has some.
  const raw = useSyncExternalStore<string | null>(
    subscribeRecentTitles,
    readRecentTitles,
    () => null
  );
  if (raw === null) return null;

  const titles = parseRecentTitles(raw);
  if (titles.length === 0) {
    return (
      <Text size="2" color="gray">
        Search for a movie or a TV show to follow it, or to mark it as seen.
      </Text>
    );
  }

  return (
    <>
      <section aria-labelledby="recent-titles">
        <Flex align="center" justify="between" mb="1">
          <Text id="recent-titles" size="2" weight="medium">
            Recent
          </Text>
          <Button
            size="1"
            variant="ghost"
            color="gray"
            onClick={clearRecentTitles}
          >
            Clear
          </Button>
        </Flex>
        {titles.map((title) => (
          <Link
            key={title.href}
            href={title.href}
            className="title-row"
            // It moves to the top, but not before the layer has closed: the
            // list would jump under the finger.
            onClick={() => setTimeout(() => rememberTitle(title), 1000)}
          >
            <Poster url={title.posterUrl} alt="" width={36} />
            <Flex direction="column" flexGrow="1" minWidth="0">
              <Text size="2" weight="medium">
                {title.name}
              </Text>
              <Text size="1" color="gray">
                {title.kind === "movie" ? "Movie" : "TV show"}
                {title.year !== null && `, ${title.year}`}
              </Text>
            </Flex>
          </Link>
        ))}
      </section>
      {/* The page's own credit is covered. */}
      <SiteFooter />
    </>
  );
}

/** For the pages someone signs in on. */
export function ForgetTitles() {
  useEffect(clearRecentTitles, []);
  return null;
}
