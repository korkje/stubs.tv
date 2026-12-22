/**
 * The last few searches, for the empty search page. Kept in this browser and
 * never sent anywhere (docs/PRIVACY.md); signing out clears them, and so does
 * reaching a sign-in page, so they never meet another account.
 */
const KEY = "stubs.recent-searches";
const MAX = 8;

const listeners = new Set<() => void>();

/** The raw stored value: a string, so it can be a store snapshot. */
export function readRecentSearches(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    // Storage can be unavailable (privacy modes); there is just no list then.
    return "";
  }
}

export function parseRecentSearches(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((q) => typeof q === "string")
      : [];
  } catch {
    return [];
  }
}

/** The list with `query` first, once. */
export function withSearch(list: string[], query: string): string[] {
  const same = (q: string) => q.toLowerCase() === query.toLowerCase();
  return [query, ...list.filter((q) => !same(q))].slice(0, MAX);
}

function write(raw: string | null) {
  try {
    if (raw === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, raw);
  } catch {
    // As above.
  }
  listeners.forEach((notify) => notify());
}

export function rememberSearch(query: string) {
  write(
    JSON.stringify(withSearch(parseRecentSearches(readRecentSearches()), query))
  );
}

export function clearRecentSearches() {
  write(null);
}

export function subscribeRecentSearches(notify: () => void) {
  listeners.add(notify);
  return () => void listeners.delete(notify);
}
