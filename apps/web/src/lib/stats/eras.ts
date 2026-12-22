/** What is picked in the heatmap: a square, a whole genre, a whole decade, or
 *  nothing (both null). An empty genre is the titles that have none. */
export interface EraSelection {
  genre: string | null;
  decade: number | null;
}

const PATH = "/app/stats";

/** How "no genre" is spelled in the URL, where an empty value reads as absent. */
const NO_GENRE = "none";

export function eraHref({ genre, decade }: EraSelection): string {
  const params = new URLSearchParams();
  if (genre !== null) params.set("genre", genre || NO_GENRE);
  if (decade !== null) params.set("decade", String(decade));
  const query = params.toString();
  return query ? `${PATH}?${query}` : PATH;
}

export function parseEra(params: {
  genre?: string | string[];
  decade?: string | string[];
}): EraSelection {
  const genre = typeof params.genre === "string" ? params.genre : "";
  const decade = typeof params.decade === "string" ? params.decade : "";
  return {
    genre: genre === "" ? null : genre === NO_GENRE ? "" : genre,
    decade: /^\d{3}0$/.test(decade) ? Number(decade) : null,
  };
}

/** "Drama, 2010s", "Drama" or "2010s". */
export function eraLabel({ genre, decade }: EraSelection): string {
  return [
    genre === "" ? "No genre" : genre,
    decade === null ? null : `${decade}s`,
  ]
    .filter(Boolean)
    .join(", ");
}
