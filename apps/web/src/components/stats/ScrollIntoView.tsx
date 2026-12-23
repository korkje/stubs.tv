"use client";

import { useEffect, useRef, useState } from "react";
import { wentBack } from "@/lib/went-back";

/**
 * Brings its content on screen, with some of what follows it, when it mounts
 * and when `label` changes. It moves no more than needed: not at all on going
 * back to where the page was scrolled, or when the label changes in view.
 */
export function ScrollIntoView({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [still] = useState(wentBack);
  const shown = useRef(still ? label : null);

  useEffect(() => {
    const before = shown.current;
    shown.current = label;
    if (before === label) return;
    const { top, bottom } = ref.current!.getBoundingClientRect();
    if (before !== null && top >= 0 && bottom <= window.innerHeight) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current!.scrollIntoView({
      block: "nearest",
      behavior: calm ? "auto" : "smooth",
    });
  }, [label]);

  return (
    <div ref={ref} className="scroll-into-view">
      <div key={label} className={still ? undefined : "row-enter"}>
        {children}
      </div>
    </div>
  );
}
