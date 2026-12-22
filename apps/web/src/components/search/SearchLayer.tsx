"use client";

import { useEffect, useRef, useState } from "react";
import { Badge, Container, Flex, Text, VisuallyHidden } from "@radix-ui/themes";
import { SiteFooter } from "@/components/SiteFooter";
import { AnimatedRows } from "@/components/library/AnimatedRows";
import { LibraryRow } from "@/components/library/LibraryRow";
import { FollowStar } from "@/components/tracking/FollowStar";
import { SeenEye } from "@/components/tracking/SeenEye";
import type { SearchHit } from "@/lib/search/types";
import { markSeen, setFollowing, unmarkSeen } from "@/lib/tracking/actions";
import { RecentSearches } from "./RecentSearches";
import type { SearchState } from "./useSearch";

/**
 * What hangs from the bar while search is open, over the page it was opened
 * on, which stays as it was underneath. It is as tall as the recent searches
 * at first, with the page dimmed below, and grows to the whole screen once
 * there are results to fill it with.
 */
export function SearchLayer({
  open,
  state,
  pending,
  onPick,
  onUse,
  onChange,
  onScroll,
  onClose,
}: {
  open: boolean;
  state: SearchState | null;
  pending: boolean;
  /** A recent search was picked. */
  onPick: (query: string) => void;
  /** A result was opened or marked, so the search was worth remembering. */
  onUse: () => void;
  /** A follow or a seen mark was saved: the page below may be out of date. */
  onChange: () => void;
  onScroll: () => void;
  /** The dimmed page was clicked. */
  onClose: () => void;
}) {
  // The recent searches stay until the first answer.
  const answered = state !== null && state.query !== "";
  const full = answered && state.hits.length > 0;

  // The height has to be a number for CSS to animate it.
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setHeight(entry.borderBoxSize[0].blockSize)
    );
    observer.observe(contentRef.current!);
    return () => observer.disconnect();
  }, []);

  const panelRef = useRef<HTMLDivElement>(null);
  const answeredQuery = state?.query;
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
  }, [answeredQuery]);

  return (
    <div
      className="search-layer"
      data-open={open}
      inert={!open}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="search-panel"
        style={{ height: !open ? 0 : full ? "100%" : height }}
        // A finger on the list is done typing; gives it the keyboard's space.
        onTouchMove={onScroll}
      >
        <div ref={contentRef}>
          <Container size="3" px="4" py="4">
            <VisuallyHidden role="status">
              {answered && !pending
                ? state.failed
                  ? "Search failed"
                  : `${state.hits.length} results for ${state.query}`
                : ""}
            </VisuallyHidden>
            {!answered ? (
              <RecentSearches onPick={onPick} />
            ) : state.failed ? (
              <Text as="p" color="gray">
                {state.failed === "limited"
                  ? "That was a lot of searches. Wait a minute, then try again."
                  : "Could not reach the metadata service. Try again in a moment."}
              </Text>
            ) : state.hits.length === 0 ? (
              <Text as="p" color="gray">
                No movies or TV shows match “{state.query}”.
              </Text>
            ) : (
              <>
                <Results hits={state.hits} onUse={onUse} onChange={onChange} />
                {/* The page's own credit is covered. */}
                <SiteFooter />
              </>
            )}
          </Container>
        </div>
      </div>
    </div>
  );
}

/** Same row as the library's lists, so the two cannot drift apart. */
function Results({
  hits,
  onUse,
  onChange,
}: {
  hits: SearchHit[];
  onUse: () => void;
  onChange: () => void;
}) {
  // What was toggled here, until the next answer carries it.
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(
    new Map()
  );
  const [lastHits, setLastHits] = useState(hits);
  if (hits !== lastHits) {
    setLastHits(hits);
    setToggled(new Map());
  }

  const toggle = (hit: SearchHit) => async (next: boolean) => {
    const set = (value: boolean) =>
      setToggled((map) => new Map(map).set(`${hit.kind}-${hit.id}`, value));
    set(next);
    onUse();
    try {
      if (hit.kind === "series") await setFollowing(hit.id, next, "/app");
      else if (next) await markSeen("movie", hit.id, "/app/library");
      else await unmarkSeen("movie", hit.id, "/app/library");
      onChange();
    } catch {
      set(!next);
    }
  };

  return (
    // Capture, because the rows are links: a click anywhere in one but its
    // toggle opens the title.
    <Flex direction="column" onClickCapture={onUse}>
      <AnimatedRows
        rows={hits.map((hit) => {
          const id = `${hit.kind}-${hit.id}`;
          const marked = toggled.get(id) ?? hit.marked;
          return {
            id,
            node: (
              <LibraryRow
                href={hit.href}
                name={hit.name}
                posterUrl={hit.posterUrl}
                date={hit.year != null ? String(hit.year) : null}
                runtimeMin={null}
                rating={null}
                overview={hit.overview}
                badge={
                  <Badge
                    size="1"
                    color={hit.kind === "series" ? "amber" : "blue"}
                    variant="soft"
                  >
                    {hit.kind === "series" ? "TV" : "Movie"}
                  </Badge>
                }
                titleIcon={
                  hit.kind === "series" ? (
                    <FollowStar
                      seriesId={hit.id}
                      following={marked}
                      onToggle={toggle(hit)}
                    />
                  ) : (
                    <SeenEye
                      movieId={hit.id}
                      seen={marked}
                      onToggle={toggle(hit)}
                    />
                  )
                }
              />
            ),
          };
        })}
      />
    </Flex>
  );
}
