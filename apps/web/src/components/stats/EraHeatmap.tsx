"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Box, Button, Flex, ScrollArea, Text } from "@radix-ui/themes";
import { formatRuntime } from "@/lib/format";
import { eraHref, eraLabel, type EraSelection } from "@/lib/stats/eras";

export interface EraCell {
  /** Empty for titles without a genre. */
  genre: string;
  decade: number;
  minutes: number;
}

/** Genres shown before "Show all". */
const ROWS = 12;

/** Shades, light to full amber. Square-rooted, because one favourite genre
 *  would otherwise leave everything else on the palest one. */
const SHADES = 5;

function shade(minutes: number, max: number): number {
  return Math.max(1, Math.ceil(Math.sqrt(minutes / max) * SHADES));
}

/** Keeps the page as tall as the screen needs it where it is scrolled to. A
 *  shorter list would otherwise pull the whole page down, squares and all. */
function holdScroll(from: HTMLElement) {
  const page = from.closest<HTMLElement>("[data-squares]");
  if (!page) return;
  const { top, height } = page.getBoundingClientRect();
  page.style.minHeight = `${Math.min(height, window.innerHeight - top)}px`;
}

/** Whole hours; a square is too small for more. */
function hours(minutes: number): string {
  return minutes < 60 ? "<1" : String(Math.round(minutes / 60));
}

/**
 * Hours watched by genre and release decade. Squares, genres and decades all
 * open the titles behind them, through the URL. Without `interactive` it is
 * the same picture with nothing to click, for the front page's sample. With
 * `arrive` the squares light up when it mounts, oldest decade first, which
 * picks up where the page's loading state leaves off.
 */
export function EraHeatmap({
  cells,
  selection = { genre: null, decade: null },
  interactive = true,
  arrive = false,
}: {
  cells: EraCell[];
  selection?: EraSelection;
  interactive?: boolean;
  arrive?: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // The ring moves on the click, not when the server has the titles ready.
  const [selected, setSelected] = useOptimistic(selection);

  const totals = new Map<string, number>();
  const minutes = new Map<string, number>();
  for (const cell of cells) {
    totals.set(cell.genre, (totals.get(cell.genre) ?? 0) + cell.minutes);
    minutes.set(`${cell.genre}/${cell.decade}`, cell.minutes);
  }
  const genres = [...totals]
    .sort((a, b) => b[1] - a[1])
    .map(([genre]) => genre);
  const max = Math.max(...cells.map((cell) => cell.minutes));

  // Every decade between the first and the last, so the gaps show as gaps.
  const known = cells.map((cell) => cell.decade);
  const first = Math.min(...known);
  const decades = Array.from(
    { length: (Math.max(...known) - first) / 10 + 1 },
    (_, index) => first + index * 10
  );

  const [showAll, setShowAll] = useState(
    selection.genre !== null && genres.indexOf(selection.genre) >= ROWS
  );
  const shown = showAll ? genres : genres.slice(0, ROWS);

  const target = (
    to: EraSelection,
    className: string,
    children: React.ReactNode,
    label?: string
  ) => {
    if (!interactive) return <span className={className}>{children}</span>;
    const current =
      to.genre === selected.genre && to.decade === selected.decade;
    const next = current ? { genre: null, decade: null } : to;
    return (
      <Link
        className={className}
        href={eraHref(next)}
        scroll={false}
        prefetch={false}
        aria-current={current ? "true" : undefined}
        aria-label={label}
        title={label}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
          event.preventDefault();
          holdScroll(event.currentTarget);
          startTransition(() => {
            setSelected(next);
            router.push(eraHref(next), { scroll: false });
          });
        }}
      >
        {children}
      </Link>
    );
  };

  return (
    <Flex direction="column" gap="3">
      <ScrollArea scrollbars="horizontal">
        <table
          className={arrive ? "eras eras-arrive" : "eras"}
          style={{ "--eras-decades": decades.length } as React.CSSProperties}
        >
          <thead>
            <tr>
              <td />
              {decades.map((decade) => (
                <th key={decade} scope="col">
                  {target({ genre: null, decade }, "eras-label", `${decade}s`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((genre, row) => (
              <tr key={genre}>
                <th scope="row">
                  {target(
                    { genre, decade: null },
                    "eras-label",
                    genre || "No genre"
                  )}
                </th>
                {decades.map((decade, column) => {
                  const value = minutes.get(`${genre}/${decade}`) ?? 0;
                  return (
                    <td
                      key={decade}
                      style={
                        {
                          // Capped, so a long tail of genres doesn't trail in.
                          "--eras-step": column + Math.min(row, ROWS) / 2,
                        } as React.CSSProperties
                      }
                    >
                      {value > 0 ? (
                        target(
                          { genre, decade },
                          `eras-cell eras-shade-${shade(value, max)}`,
                          hours(value),
                          `${eraLabel({ genre, decade })}: ${formatRuntime(value)}`
                        )
                      ) : (
                        <span className="eras-cell" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>

      <Flex align="center" justify="between" gap="3" minHeight="var(--space-5)">
        {genres.length > ROWS ? (
          <Button
            size="1"
            variant="ghost"
            color="gray"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? "Show fewer genres" : `Show all ${genres.length} genres`}
          </Button>
        ) : (
          <Box />
        )}
        <Flex align="center" gap="1" aria-hidden>
          <Text size="1" color="gray" mr="1">
            Fewer hours
          </Text>
          {Array.from({ length: SHADES }, (_, index) => (
            <span key={index} className={`eras-key eras-shade-${index + 1}`} />
          ))}
          <Text size="1" color="gray" ml="1">
            More
          </Text>
        </Flex>
      </Flex>
    </Flex>
  );
}
