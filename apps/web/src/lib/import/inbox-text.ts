// The inbox's words that depend on numbers, kept apart to be tested.

import { formatDate } from "@/lib/format";
import type { InboxBundle } from "./types";

export const number = (n: number) => n.toLocaleString("en");

export const count = (n: number, one: string, many = `${one}s`) =>
  `${number(n)} ${n === 1 ? one : many}`;

/** "a", "a and b", "a, b and c". */
export function list(parts: string[]): string {
  if (parts.length < 2) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** [1, 2, 3, 5] → "seasons 1–3 and 5"; season 0 is the specials. */
export function seasonsText(seasons: number[]): string {
  const sorted = seasons.filter((n) => n > 0).sort((a, b) => a - b);
  const ranges: [number, number][] = [];
  for (const n of sorted) {
    const last = ranges.at(-1);
    if (last && last[1] === n - 1) last[1] = n;
    else ranges.push([n, n]);
  }
  const numbered = list(
    ranges.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`))
  );
  return list([
    ...(numbered
      ? [`${sorted.length === 1 ? "season" : "seasons"} ${numbered}`]
      : []),
    ...(seasons.includes(0) ? ["specials"] : []),
  ]);
}

/** "3 Apr 2019", or "3 Apr 2019 – 5 Jun 2020". Empty when unknown. */
export function datesText(first: string | null, last: string | null): string {
  if (!first || !last) return "";
  return first === last
    ? formatDate(first)
    : `${formatDate(first)} – ${formatDate(last)}`;
}

/** Why we aren't sure of a show's episodes. */
export function whyText(whys: string[]): string {
  const [why] = whys;
  if (whys.length > 1) return "Some of the titles don’t quite fit.";
  switch (why) {
    case "order":
      return "Placed by their order in the season. The titles matched none.";
    case "similar":
      return "The titles are close, but not the same.";
    case "other-season":
      return "The titles fit, but in another season.";
    case "number":
      return "The numbers fit, but it may be another show.";
    default:
      return "The titles fit, but it may be another show.";
  }
}

/** What the file calls a show: "Name" of "Name: Season 1: Title". */
export function sentName(bundle: Pick<InboxBundle, "title" | "lines">): string {
  return bundle.lines === 1 ? bundle.title : bundle.title.split(": ")[0];
}

/** What to search for: the name, without a subtitle in another language. */
export function searchName(
  bundle: Pick<InboxBundle, "title" | "lines">
): string {
  return sentName(bundle).split(/: | [–—-] /)[0];
}

/** A line without the show's name, which stands above it already. */
export function withoutName(title: string, isAlone: boolean): string {
  const rest = title.split(": ").slice(1).join(": ");
  return isAlone || !rest ? title : rest;
}
