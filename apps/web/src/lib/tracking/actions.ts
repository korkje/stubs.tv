"use server";

import { revalidatePath } from "next/cache";
import { mayCallProvider } from "@/lib/account-limits";
import { requireWriteAccess } from "@/lib/plan";
import { ensureMovieIngested, ensureSeriesIngested } from "@/lib/metadata/ingest";

type WatchableType = "episode" | "movie";
type RateableType = "series" | "season" | "episode" | "movie";

/*
 * Every action below relies on row level security rather than checking
 * ownership itself: the policies only permit rows whose user_id matches the
 * caller, so a forged id in a form cannot touch someone else's history.
 * requireWriteAccess adds the plan gate on top — read-only accounts are
 * redirected to the plans page instead of writing.
 */

function fail(context: string, error: { message: string } | null): void {
  if (error) throw new Error(`Could not ${context}: ${error.message}`);
}

/**
 * Marks one episode or film as seen, dated now.
 *
 * A film can be marked straight from the search results, whose row is still
 * a stub — see the note on ensureSeriesIngested's call in setFollowing for
 * why that has to be filled in here.
 *
 * `revalidate` is optional here and on unmarkSeen/setFollowing: a surface
 * whose rows live in client state (the feed, the library lists) must never
 * revalidate its own path — a revalidatePath from an action re-renders the
 * viewed route immediately, yanking the server tree out from under the
 * client-held rows. Such callers pass another affected path, or nothing.
 */
export async function markSeen(
  entityType: WatchableType,
  entityId: number,
  revalidate?: string
) {
  const { supabase, userId } = await requireWriteAccess();

  const { error } = await supabase.from("watches").upsert(
    {
      user_id: userId,
      entity_type: entityType,
      entity_id: entityId,
      watched_at: new Date().toISOString(),
    },
    { onConflict: "user_id,entity_type,entity_id", ignoreDuplicates: true }
  );

  fail("mark as seen", error);

  // Episodes only exist as rows once their series was ingested, so reaching
  // one means the work is already done.
  if (entityType === "movie")
    await ensureMovieIngested(entityId, () => mayCallProvider("title", userId));

  if (revalidate) revalidatePath(revalidate);
}

/**
 * Marks or unmarks a handful of episodes together: a feed card holding what
 * one season put out in a day. Named one by one because that can be part of a
 * season, which mark_episodes_seen has no way to say. Undated, like the other
 * bulk marks and for the same reason.
 */
export async function setEpisodesSeen(
  episodeIds: number[],
  seen: boolean,
  revalidate?: string
) {
  const { supabase, userId } = await requireWriteAccess();

  const { error } = seen
    ? await supabase.from("watches").upsert(
        episodeIds.map((id) => ({
          user_id: userId,
          entity_type: "episode" as const,
          entity_id: id,
          watched_at: null,
        })),
        { onConflict: "user_id,entity_type,entity_id", ignoreDuplicates: true }
      )
    : await supabase
        .from("watches")
        .delete()
        .eq("user_id", userId)
        .eq("entity_type", "episode")
        .in("entity_id", episodeIds);

  fail(seen ? "mark episodes as seen" : "unmark episodes", error);
  if (revalidate) revalidatePath(revalidate);
}

export async function unmarkSeen(
  entityType: WatchableType,
  entityId: number,
  revalidate?: string
) {
  const { supabase, userId } = await requireWriteAccess();

  const { error } = await supabase
    .from("watches")
    .delete()
    .eq("user_id", userId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId);

  fail("unmark", error);
  if (revalidate) revalidatePath(revalidate);
}

/**
 * Marks a whole season, or a whole show when seasonNumber is null (specials
 * included — they are episodes like any other).
 *
 * The database picks the episodes, so the page never has to serialise
 * hundreds of ids into the client payload, and unaired episodes are skipped
 * there rather than here. Existing rows keep their dates; newly marked ones
 * record no date, since a bulk mark is almost always backfilled history and a
 * fabricated timestamp would corrupt the activity analytics.
 */
export async function markEpisodesSeen(
  seriesId: number,
  seasonNumber: number | null,
  revalidate: string
) {
  const { supabase } = await requireWriteAccess();

  // The parameter defaults to null in SQL (meaning "the whole show"), which
  // the generated types express as optional rather than nullable.
  const { error } = await supabase.rpc("mark_episodes_seen", {
    p_series_id: seriesId,
    p_season_number: seasonNumber ?? undefined,
  });

  fail("mark episodes as seen", error);
  revalidatePath(revalidate);
}

export async function unmarkEpisodesSeen(
  seriesId: number,
  seasonNumber: number | null,
  revalidate: string
) {
  const { supabase } = await requireWriteAccess();

  const { error } = await supabase.rpc("unmark_episodes_seen", {
    p_series_id: seriesId,
    p_season_number: seasonNumber ?? undefined,
  });

  fail("unmark episodes", error);
  revalidatePath(revalidate);
}

/**
 * Follows or unfollows a show.
 *
 * Following is also the point a show gets fetched in full. Search resolves
 * its hits to stub rows — a name and a provider id, nothing else (see
 * resolve_entities) — and until this ran, only opening the show's own page
 * filled one in. A show followed from the search results therefore sat in the
 * library as a bare name with no artwork, and contributed nothing to the feed
 * at all, since that reads episodes and a stub has none. The fetch is the
 * same one the show's page performs, so following a show already on file
 * costs a single freshness check.
 *
 * Deliberately after the follow is written, and deliberately not caught: the
 * follow survives a provider outage, and a failed fetch surfaces as a failed
 * action — the star snaps back and the retry ingests — rather than quietly
 * leaving the stub behind.
 */
export async function setFollowing(
  seriesId: number,
  following: boolean,
  revalidate?: string
) {
  const { supabase, userId } = await requireWriteAccess();

  if (following) {
    const { error } = await supabase.from("follows").upsert(
      { user_id: userId, entity_type: "series", entity_id: seriesId },
      { onConflict: "user_id,entity_type,entity_id", ignoreDuplicates: true }
    );
    fail("follow", error);
    await ensureSeriesIngested(seriesId, () =>
      mayCallProvider("title", userId)
    );
  } else {
    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("user_id", userId)
      .eq("entity_type", "series")
      .eq("entity_id", seriesId);
    fail("unfollow", error);
  }

  if (revalidate) revalidatePath(revalidate);
}

/** Sets or clears a 1–10 score. Ratings are independent of watch state. */
export async function setRating(
  entityType: RateableType,
  entityId: number,
  score: number | null,
  revalidate: string
) {
  const { supabase, userId } = await requireWriteAccess();

  if (score === null) {
    const { error } = await supabase
      .from("ratings")
      .delete()
      .eq("user_id", userId)
      .eq("entity_type", entityType)
      .eq("entity_id", entityId);
    fail("clear rating", error);
  } else {
    const { error } = await supabase.from("ratings").upsert(
      {
        user_id: userId,
        entity_type: entityType,
        entity_id: entityId,
        score,
        // Theirs now, so undoing an import must leave it.
        import_job_id: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,entity_type,entity_id" }
    );
    fail("save rating", error);
  }

  revalidatePath(revalidate);
}
