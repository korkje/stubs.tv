"use client";

import { useEffect, useState } from "react";
import NumberFlow, { NumberFlowGroup } from "@number-flow/react";

/**
 * An animated watch-time figure ("108d 19h 12m"). NumberFlow handles the
 * digit transitions (chosen over Motion+'s AnimateNumber because it is MIT
 * off plain npm — the paid registry was the one thing a self-hoster
 * couldn't install, see docs/plans/going-public.md — and the two looked
 * near-identical side by side). The Group keeps the units' spins in
 * lockstep; the unit letters are styled down via ::part(suffix) in
 * globals.css. Reduced motion is respected by default.
 *
 * With `arrive` (the default) the figure counts up from zero on mount —
 * the unit structure is fixed by the final value, so nothing appears or
 * shifts mid-count. Either way, a later change to `minutes` rolls the
 * digits from where they stand: surfaces that revalidate (the series page)
 * or adjust client-side (the library totals) animate for free.
 */
export function TimeFigure({
  minutes,
  arrive = true,
}: {
  minutes: number;
  arrive?: boolean;
}) {
  const [arrived, setArrived] = useState(!arrive);
  // The count starts after the first paint: render zeros, then set the real
  // value one frame later. setState lives in the rAF callback, not the
  // effect body, so the first frame is guaranteed and the lint stays green.
  useEffect(() => {
    if (arrived) return;
    const id = requestAnimationFrame(() => setArrived(true));
    return () => cancelAnimationFrame(id);
  }, [arrived]);

  const days = Math.floor(minutes / (60 * 24));
  const hours = Math.floor((minutes % (60 * 24)) / 60);
  const mins = minutes % 60;
  const parts = [
    { value: days, suffix: "d" },
    { value: hours, suffix: "h" },
    { value: mins, suffix: "m" },
  ].filter((part) => part.value > 0);

  if (parts.length === 0) return <>—</>;

  return (
    <NumberFlowGroup>
      <span className="time-stat" style={{ whiteSpace: "nowrap" }}>
        {parts.map((part, index) => (
          <span key={part.suffix}>
            {index > 0 && " "}
            <NumberFlow
              value={arrived ? part.value : 0}
              suffix={part.suffix}
            />
          </span>
        ))}
      </span>
    </NumberFlowGroup>
  );
}
