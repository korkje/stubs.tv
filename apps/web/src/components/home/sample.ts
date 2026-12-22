import type { Slice } from "@/components/library/Ticket";
import type { EraCell } from "@/components/stats/EraHeatmap";

/*
 * The invented library on the front page. Written out rather than random, so
 * the page stays static and the same for everyone.
 */

/** Hours per slice of the barcode, oldest first. */
const HOURS = [
  2, 0, 0, 3, 0, 2, 5, 0, 2, 7, 4, 0, 3, 9, 6, 2, 14, 11, 5, 18, 9, 22, 16, 7,
  12, 31, 24, 10, 19, 38, 27, 15, 42, 35, 21, 48, 30, 57, 44, 26, 61, 52, 39,
  70, 47, 64, 55, 33,
];

const FIRST = Date.UTC(1971, 2, 1);
const LAST = Date.UTC(2026, 10, 30);
const DAY = 24 * 60 * 60 * 1000;

const isoDate = (time: number) => new Date(time).toISOString().slice(0, 10);
const edge = (index: number) => FIRST + ((LAST - FIRST) / HOURS.length) * index;

export const sampleTimeline: Slice[] = HOURS.map((hours, index) => ({
  from_date: isoDate(edge(index)),
  to_date: isoDate(edge(index + 1) - DAY),
  minutes: hours * 60 + (hours && (index * 17) % 60),
}));

const total = sampleTimeline.reduce((sum, slice) => sum + slice.minutes, 0);
export const sampleMovieMinutes = Math.round(total * 0.21);
export const sampleEpisodeMinutes = total - sampleMovieMinutes;

/** Hours per decade from the 1970s, genre by genre. */
const ERAS: Record<string, number[]> = {
  Drama: [6, 11, 38, 118, 247, 196],
  Comedy: [0, 14, 61, 143, 92, 58],
  "Science Fiction": [9, 27, 72, 54, 81, 49],
  Crime: [4, 0, 16, 87, 63, 34],
  Mystery: [0, 8, 21, 12, 44, 71],
  Horror: [7, 19, 5, 3, 22, 17],
};

export const sampleEras: EraCell[] = Object.entries(ERAS).flatMap(
  ([genre, hours]) =>
    hours.flatMap((value, index) =>
      value ? [{ genre, decade: 1970 + index * 10, minutes: value * 60 }] : []
    )
);
