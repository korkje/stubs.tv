"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Button, Flex, Text } from "@radix-ui/themes";
import { CounterClockwiseClockIcon } from "@radix-ui/react-icons";
import {
  clearRecentSearches,
  parseRecentSearches,
  readRecentSearches,
  subscribeRecentSearches,
} from "@/lib/recent-searches";

/** The search layer before anything is searched for. */
export function RecentSearches({
  onPick,
}: {
  onPick: (query: string) => void;
}) {
  // null until hydrated: the server cannot know, and guessing "none" would
  // flash the hint below at everyone who has some.
  const raw = useSyncExternalStore<string | null>(
    subscribeRecentSearches,
    readRecentSearches,
    () => null
  );
  if (raw === null) return null;

  const searches = parseRecentSearches(raw);
  if (searches.length === 0) {
    return (
      <Text size="2" color="gray">
        Search for a movie or a TV show to follow it, or to mark it as seen.
      </Text>
    );
  }

  return (
    <section aria-labelledby="recent-searches">
      <Flex align="center" justify="between" mb="1">
        <Text id="recent-searches" size="2" weight="medium">
          Recent searches
        </Text>
        <Button
          size="1"
          variant="ghost"
          color="gray"
          onClick={clearRecentSearches}
        >
          Clear
        </Button>
      </Flex>
      {searches.map((query) => (
        <button
          key={query}
          type="button"
          className="recent-search"
          onClick={() => onPick(query)}
        >
          <CounterClockwiseClockIcon aria-hidden color="var(--gray-9)" />
          <Text size="3" truncate>
            {query}
          </Text>
        </button>
      ))}
    </section>
  );
}

/** For the pages someone signs in on. */
export function ForgetSearches() {
  useEffect(clearRecentSearches, []);
  return null;
}
