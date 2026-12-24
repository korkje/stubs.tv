/** Where a season stands on its release, for its tab and the line under it. */
export type SeasonState = "upcoming" | "airing" | null;

type Season = { season_number: number | null; aired_count: number | null };

/**
 * A season is airing when some of it is out and more has a date to come. A
 * missing date alone does not count: TVDB leaves gaps in old seasons, which
 * would look unfinished forever. For the same reason a season with nothing out
 * and no date is only upcoming on a running show with nothing out after it.
 * Specials come and go beside the seasons, so they are never either.
 */
export function seasonState(
  season: Season,
  {
    nextAired,
    seasons,
    ended,
  }: { nextAired: string | undefined; seasons: Season[]; ended: boolean }
): SeasonState {
  const number = season.season_number ?? 0;
  if (number === 0) return null;
  if ((season.aired_count ?? 0) > 0) return nextAired ? "airing" : null;
  if (nextAired) return "upcoming";
  const passed = seasons.some(
    (row) => (row.season_number ?? 0) > number && (row.aired_count ?? 0) > 0
  );
  return ended || passed ? null : "upcoming";
}

/** The first date still to come in each season, from episodes in date order. */
export function nextAiredBySeason(
  episodes: { season_number: number; aired: string | null }[]
): Map<number, string> {
  const next = new Map<number, string>();
  for (const { season_number, aired } of episodes) {
    if (aired && !next.has(season_number)) next.set(season_number, aired);
  }
  return next;
}
