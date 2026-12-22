"use client";

import { useState } from "react";
import Link from "next/link";
import { Box, Flex, Text } from "@radix-ui/themes";
import { TimeFigure } from "@/components/TimeFigure";
import { formatMonth, formatRuntime } from "@/lib/format";

/** One slice of the release_timeline function's answer. */
export interface Slice {
  from_date: string;
  to_date: string;
  minutes: number;
}

/**
 * The brand's ticket, with the watch time on its body and a barcode of when
 * all of it was released on the stub. The shape and the tear are CSS
 * (`.ticket` in globals.css). Used by the library's header and, with sample
 * numbers, by the front page.
 */
export function Ticket({
  episodeMinutes,
  movieMinutes,
  timeline,
  statsHref,
}: {
  episodeMinutes: number;
  movieMinutes: number;
  timeline: Slice[];
  /** Where the barcode's "Stats" link goes; none without it. */
  statsHref?: string;
}) {
  return (
    <div className="ticket">
      <div className="ticket-body">
        <Text as="div" size="1" color="gray">
          Total time
        </Text>
        <Text
          as="div"
          size={{ initial: "8", md: "9" }}
          weight="bold"
          style={{ whiteSpace: "nowrap" }}
        >
          <TimeFigure minutes={episodeMinutes + movieMinutes} />
        </Text>
        <Flex gap="2px" height="8px" mt="3" mb="2" aria-hidden>
          <Share minutes={episodeMinutes} color="var(--accent-9)" />
          <Share minutes={movieMinutes} color="var(--gray-9)" />
        </Flex>
        <Flex wrap="wrap" gapX="5" gapY="1">
          <Part label="Shows" minutes={episodeMinutes} color="var(--accent-9)" />
          <Part label="Movies" minutes={movieMinutes} color="var(--gray-9)" />
        </Flex>
      </div>
      {timeline.length > 0 && (
        <div className="ticket-stub">
          <Barcode timeline={timeline} statsHref={statsHref} />
        </div>
      )}
    </div>
  );
}

function Share({ minutes, color }: { minutes: number; color: string }) {
  if (minutes <= 0) return null;
  return (
    <Box
      style={{
        flex: `${minutes} 0 0`,
        minWidth: 4,
        background: color,
        borderRadius: "var(--radius-1)",
      }}
    />
  );
}

function Part({
  label,
  minutes,
  color,
}: {
  label: string;
  minutes: number;
  color: string;
}) {
  return (
    <Flex align="center" gap="1">
      <Box
        width="8px"
        height="8px"
        style={{ background: color, borderRadius: 2 }}
        aria-hidden
      />
      <Text size="1" color="gray">
        {label}
      </Text>
      <Text size="1" weight="medium">
        <TimeFigure minutes={minutes} />
      </Text>
    </Flex>
  );
}

/** "Mar 2004", or "Mar 2004 – Jul 2005" for a slice crossing months. */
function sliceLabel({ from_date, to_date }: Slice): string {
  const from = formatMonth(from_date);
  const to = formatMonth(to_date);
  return from === to ? from : `${from} – ${to}`;
}

function Barcode({ timeline, statsHref }: { timeline: Slice[]; statsHref?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...timeline.map((slice) => slice.minutes));
  const slice = active === null ? null : timeline[active];
  const first = timeline[0].from_date.slice(0, 4);
  const last = timeline[timeline.length - 1].to_date.slice(0, 4);

  // One handler on the row instead of one per bar: a touch stays captured by
  // the element it started on, so per-bar enter events never fire mid-drag.
  const point = (event: React.PointerEvent<HTMLDivElement>) => {
    const x = event.clientX;
    const index = Array.from(event.currentTarget.children).findIndex(
      (bar) => x < bar.getBoundingClientRect().right
    );
    setActive(index === -1 ? null : index);
  };

  return (
    <div>
      <Flex justify="between" gap="2" mb="2">
        <Text size="1" weight="bold" truncate>
          {slice ? sliceLabel(slice) : "By release date"}
        </Text>
        {slice ? (
          <Text size="1" weight="bold" style={{ whiteSpace: "nowrap" }}>
            {formatRuntime(slice.minutes)}
          </Text>
        ) : (
          statsHref && (
            <Text size="1" weight="bold" asChild>
              <Link href={statsHref} style={{ color: "inherit" }}>
                Stats
              </Link>
            </Text>
          )
        )}
      </Flex>
      <div
        className="barcode"
        role="img"
        aria-label={`Watch time by release date, ${first} to ${last}`}
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={() => setActive(null)}
        onPointerCancel={() => setActive(null)}
      >
        {timeline.map((bar, index) => (
          <div key={bar.from_date}>
            <div
              style={{
                // Empty slices keep a sliver, so the code reads as a code.
                height: `${Math.max(3, (bar.minutes / max) * 100)}%`,
                opacity: active === null || active === index ? 1 : 0.4,
                animationDelay: `${index * 8}ms`,
              }}
            />
          </div>
        ))}
      </div>
      <Flex justify="between" mt="1">
        <Text size="1">{first}</Text>
        {last !== first && <Text size="1">{last}</Text>}
      </Flex>
    </div>
  );
}
