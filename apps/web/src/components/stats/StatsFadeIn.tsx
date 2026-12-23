"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const FADE_MS = 250;

/** When the loading state came on screen, while it is there. */
let loadingSince: number | null = null;

const never = () => () => {};

/**
 * FadeIn for the stats page, whose loading state is the same page without its
 * numbers. Whichever of the two is first on screen fades in, and the page
 * carries on from where its loading state had come to, so it never blinks.
 */
export function StatsFadeIn({
  loading = false,
  children,
}: {
  loading?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // What the server rendered is on screen before any of this runs.
  const hydrating = useSyncExternalStore(
    never,
    () => false,
    () => true
  );
  const [fresh] = useState(!hydrating);

  useLayoutEffect(() => {
    if (!fresh) return;
    const now = performance.now();
    if (loading) loadingSince = now;
    const elapsed = now - (loadingSince ?? now);
    if (elapsed >= FADE_MS) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animation = ref.current!.animate(
      [
        { opacity: 0, transform: calm ? "none" : "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: FADE_MS, easing: "ease-out" }
    );
    animation.currentTime = elapsed;
    return () => animation.cancel();
  }, [fresh, loading]);

  // Not in the effect above: its cleanup would run before the page's own
  // effect has read it.
  useEffect(() => {
    if (!loading) return;
    return () => {
      loadingSince = null;
    };
  }, [loading]);

  return <div ref={ref}>{children}</div>;
}
