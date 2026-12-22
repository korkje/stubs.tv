import { NextResponse } from "next/server";
import { mayCallProvider } from "@/lib/account-limits";
import { getMetadataProvider } from "@/lib/metadata/provider";
import {
  resolveSearchResults,
  searchScores,
  titlePath,
} from "@/lib/metadata/ingest";
import { isSearchable, type SearchHit } from "@/lib/search/types";
import { createClient } from "@/lib/supabase/server";

/** Longer than any title; the rest is not worth sending to the provider. */
const MAX_QUERY = 100;

/**
 * The results for the search layer (components/search), as JSON. A route
 * handler and not a server action, because actions run one at a time: a
 * search nobody is waiting for any more would hold up the next one.
 */
export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") ?? "")
    .trim()
    .slice(0, MAX_QUERY);

  // The middleware already turns signed-out requests away; this is the
  // fallback, since a search spends provider calls and writes stub rows.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  if (!isSearchable(query)) return json([]);

  if (!(await mayCallProvider("search", user.id)))
    return NextResponse.json(
      { error: "Too many searches" },
      { status: 429, headers: { "Retry-After": "60" } }
    );

  let results;
  try {
    // 12 per kind, with every slot spent on something we track.
    results = await getMetadataProvider().search(query, { limit: 12 });
  } catch (error) {
    console.error("Search failed at the provider", error);
    return NextResponse.json(
      { error: "Provider unavailable" },
      { status: 502 }
    );
  }

  // Give every hit an internal ID so links never expose provider IDs.
  const ids = await resolveSearchResults(results);
  const idsOf = (kind: SearchHit["kind"]) =>
    results
      .filter((result) => result.kind === kind)
      .map((result) => ids.get(`${kind}:${result.providerId}`))
      .filter((id): id is number => id != null);

  // The user's own state for these hits, for each row's star or eye. RLS
  // scopes both to the signed-in user.
  const [scores, follows, watches] = await Promise.all([
    searchScores(results, ids),
    supabase
      .from("follows")
      .select("entity_id")
      .eq("entity_type", "series")
      .in("entity_id", idsOf("series")),
    supabase
      .from("watches")
      .select("entity_id")
      .eq("entity_type", "movie")
      .in("entity_id", idsOf("movie")),
  ]);
  if (follows.error)
    throw new Error(`Could not read follows: ${follows.error.message}`);
  if (watches.error)
    throw new Error(`Could not read watches: ${watches.error.message}`);
  const marked = {
    series: new Set(follows.data.map((row) => row.entity_id)),
    movie: new Set(watches.data.map((row) => row.entity_id)),
  };

  // TVDB's own order is close to random ("Harry Potter" lists fan films
  // before the real ones), so rank by popularity instead. Unscored hits sink
  // to the bottom in provider order (the sort is stable).
  const score = (result: (typeof results)[number]) =>
    scores.get(`${result.kind}:${result.providerId}`) ?? -1;
  const hits = [...results]
    .sort((a, b) => score(b) - score(a))
    .flatMap((result): SearchHit[] => {
      const id = ids.get(`${result.kind}:${result.providerId}`);
      if (id == null) return [];
      return [
        {
          kind: result.kind,
          id,
          href: titlePath(result.kind, id),
          name: result.name,
          posterUrl: result.posterUrl,
          year: result.year,
          overview: result.overview,
          marked: marked[result.kind].has(id),
        },
      ];
    });
  return json(hits);
}

function json(hits: SearchHit[]) {
  return NextResponse.json(hits, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
