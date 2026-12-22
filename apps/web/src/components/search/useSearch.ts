"use client";

import { useEffect, useState } from "react";
import { isSearchable, type SearchHit } from "@/lib/search/types";

/** A pause in typing, not the gap between two letters. Every search is two
 *  calls to the metadata provider, and more for titles new to us. */
const DEBOUNCE_MS = 350;

export interface SearchState {
  /** What `hits` answers. Empty before the first answer. */
  query: string;
  hits: SearchHit[];
  /** "limited" when the account has searched too much in a minute. */
  failed: "limited" | "unreachable" | null;
}

const NOTHING: SearchState = { query: "", hits: [], failed: null };

/**
 * Searches as the query settles. The previous answer stays until the next one
 * is in, and an outdated request is dropped, so answers never arrive out of
 * order. `urgent` skips the pause, for Enter and for picking a recent search.
 */
export function useSearch(query: string, active: boolean, urgent: boolean) {
  const [state, setState] = useState(NOTHING);
  const wanted = active && isSearchable(query);

  // An emptied field starts over, or the next search would open on the
  // answer to the last one.
  if (!isSearchable(query) && state !== NOTHING) setState(NOTHING);

  useEffect(() => {
    if (!wanted) return;
    const abort = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(
            `/app/search/results?q=${encodeURIComponent(query)}`,
            { signal: abort.signal }
          );
          // Signed out in the meantime: the middleware answers with /login.
          if (response.redirected) return window.location.reload();
          if (response.status === 429)
            return setState({ query, hits: [], failed: "limited" });
          if (!response.ok)
            throw new Error(`Search answered ${response.status}`);
          setState({ query, hits: await response.json(), failed: null });
        } catch {
          if (!abort.signal.aborted)
            setState({ query, hits: [], failed: "unreachable" });
        }
      },
      urgent ? 0 : DEBOUNCE_MS
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query, wanted, urgent]);

  return {
    /** Null when there is nothing searched for. */
    state: isSearchable(query) ? state : null,
    pending: wanted && state.query !== query,
  };
}
