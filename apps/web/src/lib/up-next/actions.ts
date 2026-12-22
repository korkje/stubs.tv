"use server";

import { createClient } from "@/lib/supabase/server";
import { nextCursorId, takeCards } from "./groups";
import { SHOW_RUNTIME, ratingBounds, runtimeBounds, type Filters } from "@/lib/filters";

export interface UpNextEpisode {
  episode_id: number;
  series_id: number;
  series_name: string;
  poster_url: string | null;
  season_number: number;
  episode_number: number;
  episode_name: string | null;
  overview: string | null;
  aired: string;
  runtime_min: number | null;
  /**
   * Always false unless the feed was asked to include watched episodes —
   * but the rows have to carry it either way, because a row cannot know
   * which mode it is in and two things about it depend on the answer.
   */
  watched: boolean;
}

export interface UpNextPage {
  episodes: UpNextEpisode[];
  hasMore: boolean;
}

/** Episodes per query. Covers a page of cards unless it holds a big drop. */
const BATCH = 40;

/** Where a page ends even in the middle of a card: ten back-to-back drops of
 *  a daily show should not turn into one endless request. */
const MAX_EPISODES = 400;

/**
 * One keyset page of the up-next feed. `before` walks into the past
 * (newest first), otherwise into the future (soonest first); the cursor is
 * exclusive for the past and inclusive for the future, so seeding both
 * directions with (today, 0) splits cleanly at the Today marker.
 *
 * Filters only narrow the candidate set the cursor walks — the keyset order
 * is the feed's identity and is never up for negotiation, which is also why
 * the feed takes no sort.
 *
 * `cards` counts what the feed draws, not episodes: a season dropped in one
 * day is one card (groups.ts), and it always arrives whole, so its episode
 * count and its mark-all button are never about half of it.
 */
export async function fetchUpNext(
  before: boolean,
  cursorAired: string,
  cursorId: number,
  cards: number,
  filters?: Filters
): Promise<UpNextPage> {
  const supabase = await createClient();
  const rating = ratingBounds(filters?.rating ?? null);
  const runtime = runtimeBounds(filters?.runtime ?? null, SHOW_RUNTIME.max);

  const episodes: UpNextEpisode[] = [];
  let aired = cursorAired;
  let id = cursorId;

  while (true) {
    const { data, error } = await supabase.rpc("up_next", {
      p_before: before,
      p_aired: aired,
      p_id: id,
      p_limit: BATCH,
      p_include_watched: filters?.includeWatched ?? false,
      // Null means "no bound" throughout, which is what an untouched facet is.
      // Still an array at the SQL boundary; the function predates the
      // single-select control and = any() costs nothing.
      p_status: filters?.status ? [filters.status] : undefined,
      p_rating_min: rating.min ?? undefined,
      p_rating_max: rating.max ?? undefined,
      p_runtime_min: runtime.min ?? undefined,
      p_runtime_max: runtime.max ?? undefined,
    });

    if (error) throw new Error(`Could not load the feed: ${error.message}`);
    const batch = (data ?? []) as UpNextEpisode[];
    episodes.push(...batch);

    const page = takeCards(episodes, cards, batch.length < BATCH);
    if (page) return page;
    if (episodes.length >= MAX_EPISODES) return { episodes, hasMore: true };

    const last = episodes[episodes.length - 1];
    aired = last.aired;
    id = nextCursorId(before, last);
  }
}
