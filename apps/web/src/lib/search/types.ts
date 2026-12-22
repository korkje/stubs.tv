/** One search hit, as the browser gets it: our IDs, never the provider's. */
export interface SearchHit {
  kind: "series" | "movie";
  id: number;
  href: string;
  name: string;
  posterUrl: string | null;
  year: number | null;
  overview: string | null;
  /** Followed for a show, seen for a movie. */
  marked: boolean;
}

/** Anything shorter matches half the catalogue. Except where a single
 *  character is a word, as in Chinese or Japanese. */
export function isSearchable(query: string): boolean {
  return query.length >= 2 || /[^\u0000-\u024f]/.test(query);
}
