import type { SearchHit } from "@/lib/search/types";

/**
 * The last few titles opened or marked from search, for when search opens.
 * Kept in this browser and never sent anywhere (docs/PRIVACY.md); signing out
 * clears them, and so does reaching a sign-in page, so they never meet
 * another account.
 */
const KEY = "stubs.recent-titles";
/** What was kept until 2026-12-23: the words typed instead of the titles. */
const OLD_KEY = "stubs.recent-searches";
const MAX = 8;

export type RecentTitle = Pick<
  SearchHit,
  "kind" | "href" | "name" | "posterUrl" | "year"
>;

const listeners = new Set<() => void>();

/** The raw stored value: a string, so it can be a store snapshot. */
export function readRecentTitles(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    // Storage can be unavailable (privacy modes); there is just no list then.
    return "";
  }
}

function isTitle(value: unknown): value is RecentTitle {
  if (typeof value !== "object" || value === null) return false;
  const title = value as Record<string, unknown>;
  return (
    (title.kind === "series" || title.kind === "movie") &&
    typeof title.href === "string" &&
    title.href.startsWith("/app/") &&
    typeof title.name === "string" &&
    (title.posterUrl === null || typeof title.posterUrl === "string") &&
    (title.year === null || typeof title.year === "number")
  );
}

export function parseRecentTitles(raw: string): RecentTitle[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isTitle) : [];
  } catch {
    return [];
  }
}

/** The list with `title` first, once. */
export function withTitle(
  list: RecentTitle[],
  { kind, href, name, posterUrl, year }: RecentTitle
): RecentTitle[] {
  return [
    { kind, href, name, posterUrl, year },
    ...list.filter((other) => other.href !== href),
  ].slice(0, MAX);
}

function write(raw: string | null) {
  try {
    localStorage.removeItem(OLD_KEY);
    if (raw === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, raw);
  } catch {
    // As above.
  }
  listeners.forEach((notify) => notify());
}

export function rememberTitle(title: RecentTitle) {
  write(JSON.stringify(withTitle(parseRecentTitles(readRecentTitles()), title)));
}

export function clearRecentTitles() {
  write(null);
}

export function subscribeRecentTitles(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}
