"use client";

import { useEffect, useRef } from "react";

/** Brings its content on screen when it mounts, moving no more than needed:
 *  not at all if it is already visible. Key it on what should bring it back. */
export function ScrollIntoView({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({
      block: "nearest",
      behavior: calm ? "auto" : "smooth",
    });
  }, []);
  return (
    <div ref={ref} className="scroll-into-view row-enter">
      {children}
    </div>
  );
}
