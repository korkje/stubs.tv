"use client";

import { useEffect, useRef, useState } from "react";
import { wentBack } from "@/lib/went-back";

/**
 * Brings its content on screen, with some of what follows it, when it mounts
 * and when `label` changes. It moves no more than needed: not at all on going
 * back to where the page was scrolled, or when the label changes in view.
 *
 * It arrives like the rows under it, and from then on only fades to a new
 * label: it is the same heading in the same place, so it does not travel.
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
  const [first, setFirst] = useState<string | null>(label);
  if (first !== null && first !== label) setFirst(null);
  const entrance = still ? undefined : "row-enter";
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
      <div key={label} className={first === null ? "label-change" : entrance}>
        {children}
      </div>
    </div>
  );
}
