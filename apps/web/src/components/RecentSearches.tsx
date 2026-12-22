"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button, Flex, Text } from "@radix-ui/themes";
import { CounterClockwiseClockIcon } from "@radix-ui/react-icons";
import {
  clearRecentSearches,
  parseRecentSearches,
  readRecentSearches,
  rememberSearch,
  subscribeRecentSearches,
} from "@/lib/recent-searches";

/** The search page before anything is searched for. */
export function RecentSearches() {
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
        <Link
          key={query}
          href={`/app/search?q=${encodeURIComponent(query)}`}
          // Each search is a call to the metadata provider; only on a click.
          prefetch={false}
          className="recent-search"
        >
          <CounterClockwiseClockIcon aria-hidden color="var(--gray-9)" />
          <Text size="3" truncate>
            {query}
          </Text>
        </Link>
      ))}
    </section>
  );
}

/** Rendered with a search's results, so what found nothing is not kept. */
export function RememberSearch({ query }: { query: string }) {
  useEffect(() => rememberSearch(query), [query]);
  return null;
}

/** For the pages someone signs in on. */
export function ForgetSearches() {
  useEffect(clearRecentSearches, []);
  return null;
}
