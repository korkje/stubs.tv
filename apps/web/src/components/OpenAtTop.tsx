"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Every page opens at its top. The router leaves the scroll alone when the
 * new page's top is on screen already, and doesn't know the nav covers it, so
 * a page scrolled a little handed that on to the next one.
 *
 * Going back or forward is the browser's to restore. Render this before the
 * page: its effect then runs first, and the feed can still open at Today.
 */
export function OpenAtTop() {
  const pathname = usePathname();
  const shown = useRef(pathname);
  /** Where the browser last went by itself. */
  const popped = useRef<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      popped.current = window.location.pathname;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (popped.current !== pathname) window.scrollTo(0, 0);
    popped.current = null;
  }, [pathname]);

  return null;
}
