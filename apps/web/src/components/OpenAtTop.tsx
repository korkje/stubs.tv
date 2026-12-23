"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { setWentBack, wentBack } from "@/lib/went-back";

/**
 * Every page opens at its top. The router leaves the scroll alone when the
 * new page's top is on screen already, and doesn't know the nav covers it, so
 * a page scrolled a little handed that on to the next one.
 *
 * Going back or forward is the browser's to restore, helped by pages that
 * load more as you scroll (useLibraryPages). Render this before the page: its
 * effect then runs first, and the feed can still open at Today.
 */
export function OpenAtTop() {
  const pathname = usePathname();
  const shown = useRef(pathname);

  useEffect(() => {
    const onPopState = () => {
      // Closing search goes back too, but stays on the page.
      if (window.location.pathname !== shown.current) setWentBack(true);
    };
    // The page is back, and what happens next is new.
    const onInput = () => setWentBack(false);
    // Capture, to be ahead of the router, which may render at once.
    window.addEventListener("popstate", onPopState, true);
    window.addEventListener("pointerdown", onInput, true);
    window.addEventListener("keydown", onInput, true);
    return () => {
      window.removeEventListener("popstate", onPopState, true);
      window.removeEventListener("pointerdown", onInput, true);
      window.removeEventListener("keydown", onInput, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (!wentBack()) window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
