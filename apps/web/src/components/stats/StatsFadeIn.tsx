"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { wentBack } from "@/lib/went-back";

const FADE_MS = 250;
/**
 * When the wave of the loading state sets off (globals.css). Well clear of
 * 300 ms: React keeps a loading state up for at least that long, so every
 * quick answer lands right there, and would cut off a wave just begun.
 */
const WAVE_MS = 800;

/** When the loading state came on screen, while it is there. */
let loadingSince: number | null = null;

const never = () => () => {};

/**
 * FadeIn for the stats page, whose loading state is the same page without its
 * numbers. Whichever of the two is first on screen fades in, and the page
 * carries on from where its loading state had come to, so it never blinks.
 *
 * `data-squares` is how the squares get their light: one after another by
 * default, "together" and without going dark first when the loading state's
 * wave has been seen, since a second one would look like loading twice, and
 * "still" on going back.
 */
export function StatsFadeIn({
  loading = false,
  children,
}: {
  loading?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // What the server rendered is on screen before any of this runs, after its
  // loading state.
  const hydrating = useSyncExternalStore(
    never,
    () => false,
    () => true
  );
  const [squares] = useState(() =>
    hydrating ? "together" : wentBack() ? "still" : "in-turn"
  );

  useLayoutEffect(() => {
    const now = performance.now();
    if (loading) loadingSince = now;
    const elapsed = now - (loadingSince ?? now);
    if (elapsed > WAVE_MS) ref.current!.dataset.squares = "together";
    if (squares !== "in-turn" || elapsed >= FADE_MS) return;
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
  }, [squares, loading]);

  // Not in the effect above: its cleanup would run before the page's own
  // effect has read it.
  useEffect(() => {
    if (!loading) return;
    return () => {
      loadingSince = null;
    };
  }, [loading]);

  return (
    <div ref={ref} data-squares={squares}>
      {children}
    </div>
  );
}
