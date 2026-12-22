"use client";

import { useLibraryCounts } from "./LibraryCounts";
import { Ticket, type Slice } from "./Ticket";

/**
 * The library's header. The minutes come from the counts context, so
 * un/marking a movie in the list below rolls the figures live (the page itself
 * never revalidates, ADR-0012). The barcode waits for the next navigation: one
 * film in a whole library moves a bar by less than a pixel.
 */
export function LibraryStub({ timeline }: { timeline: Slice[] }) {
  return <Ticket {...useLibraryCounts()} timeline={timeline} statsHref="/app/stats" />;
}
