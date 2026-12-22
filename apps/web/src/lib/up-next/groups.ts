import type { UpNextEpisode } from "./actions";

/**
 * Episodes of one season that came out on the same day: one card in the feed.
 * Nearly always a single episode, but a season dropped in one go would
 * otherwise fill several screens with the same poster.
 */
function sameDrop(a: UpNextEpisode, b: UpNextEpisode): boolean {
  return (
    a.series_id === b.series_id &&
    a.season_number === b.season_number &&
    a.aired === b.aired
  );
}

/**
 * Splits a run of episodes into cards. Only neighbours join: the feed's order
 * is (aired, id), and gathering strays from elsewhere in the day would move
 * rows away from where the paging cursor thinks they are.
 */
export function groupDrops(episodes: UpNextEpisode[]): UpNextEpisode[][] {
  const groups: UpNextEpisode[][] = [];
  for (const episode of episodes) {
    const last = groups[groups.length - 1];
    if (last && sameDrop(last[0], episode)) last.push(episode);
    else groups.push([episode]);
  }
  return groups;
}

/**
 * Cuts the first `cards` whole cards off the episodes fetched so far, or
 * returns null when it takes more episodes to know where the last one ends.
 * `exhausted` says there are none.
 */
export function takeCards(
  episodes: UpNextEpisode[],
  cards: number,
  exhausted: boolean
): { episodes: UpNextEpisode[]; hasMore: boolean } | null {
  const groups = groupDrops(episodes);
  // A card is known to be whole once another one has begun after it.
  if (groups.length > cards)
    return { episodes: groups.slice(0, cards).flat(), hasMore: true };
  return exhausted ? { episodes, hasMore: false } : null;
}

/** The id to continue from after `last`: up_next's cursor is exclusive into
 *  the past and inclusive into the future. */
export function nextCursorId(before: boolean, last: UpNextEpisode): number {
  return before ? last.episode_id : last.episode_id + 1;
}
