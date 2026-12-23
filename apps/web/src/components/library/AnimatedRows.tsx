"use client";

import { Component, createRef } from "react";
import { wentBack } from "@/lib/went-back";

/**
 * A row with its identity carried EXPLICITLY, not as a React key. The
 * distinction matters: these rows can be server-rendered, and while element
 * keys survive the initial SSR payload, an RSC update from a soft
 * navigation delivers the same children with their keys stripped to
 * positions. Identity by key therefore breaks exactly when it matters —
 * mid-filter-change — making every surviving row look like a departure
 * plus an arrival.
 */
export interface AnimatedRow {
  /** Stable and data-derived (an internal id), unique within the list. */
  id: string;
  node: React.ReactNode;
  /**
   * False: the row appears in place with no entrance at all — for rows
   * paged in by lazy loading, which arrive below the fold before the user
   * scrolls to them.
   */
  entrance?: boolean;
}

/** About two rows. Anything moving further crossfades instead. */
const MAX_GLIDE_PX = 220;
const GLIDE_MS = 360;
const FADE_OUT_MS = 130;
const FADE_IN_MS = 220;
/** Arrivals hold back until the departures are nearly gone. */
const FADE_IN_DELAY_MS = 90;

interface Props {
  rows: AnimatedRow[];
  /** Space under each row. */
  gap?: string;
}

/** Where a row visually was, just before the DOM changed. */
interface Before {
  el: HTMLElement;
  top: number;
  height: number;
  opacity: number;
  visible: boolean;
}

const onScreen = (rect: DOMRect) =>
  rect.bottom > 0 && rect.top < window.innerHeight;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * List that animates the difference when its rows change (FLIP). The DOM goes
 * straight to its final layout, and everything seen is transform and opacity
 * on top of it, so no frame reflows the list.
 *
 * What it exists to prevent: closing each departed row's height makes every
 * survivor travel the sum of the gaps above it, and a filter that drops
 * fifteen rows sent the sixteenth up the page at 10,000px/s. So:
 *
 * - a survivor moving a short way glides there;
 * - one moving further fades out where it was and in where it belongs;
 * - departures fade out in place, arrivals fade in;
 * - rows off screen before and after just move.
 *
 * Remount it (by key) when the new list is not a version of the old one — a
 * different sort, another search — to get the first-load entrance instead.
 *
 * A class because getSnapshotBeforeUpdate has no hook equivalent: it reads
 * where rows ARE before the DOM changes, running animations included, which
 * is what lets a change interrupting another carry on from there.
 */
export class AnimatedRows extends Component<Props> {
  private list = createRef<HTMLDivElement>();
  private ghosts = createRef<HTMLDivElement>();
  private els = new Map<string, HTMLElement>();
  /** Position of the rows present at mount, for the staggered entrance. None
   *  when going back, which shows the list as it was left. */
  private first = new Map(
    wentBack()
      ? []
      : this.props.rows.map((row, i) => [row.id, i])
  );

  getSnapshotBeforeUpdate(prev: Props): Map<string, Before> | null {
    // A toggle or any other re-render that leaves the rows where they are
    // must not touch running animations: each one would restart its glide.
    const { rows } = this.props;
    if (
      rows.length === prev.rows.length &&
      rows.every((row, i) => row.id === prev.rows[i].id)
    )
      return null;

    const origin = this.list.current!.getBoundingClientRect().top;
    const before = new Map<string, Before>();
    for (const [id, el] of this.els) {
      const rect = el.getBoundingClientRect();
      const visible = onScreen(rect);
      before.set(id, {
        el,
        top: rect.top - origin,
        height: rect.height,
        opacity: visible ? Number(getComputedStyle(el).opacity) : 1,
        visible,
      });
    }
    return before;
  }

  componentDidUpdate(
    _props: Props,
    _state: unknown,
    before: Map<string, Before> | null
  ) {
    if (!before) return;
    const reduced = reducedMotion();
    const { rows } = this.props;

    // Animations off first, so the measurements are of the final layout; and
    // every measurement before any new animation, so the layout is read once.
    for (const el of this.els.values())
      for (const animation of el.getAnimations()) animation.cancel();
    const origin = this.list.current!.getBoundingClientRect().top;
    const after = rows.map((row) => {
      const el = this.els.get(row.id)!;
      const rect = el.getBoundingClientRect();
      return { row, el, top: rect.top - origin, visible: onScreen(rect) };
    });

    let arrivals = 0;
    for (const { row, el, top, visible } of after) {
      const was = before.get(row.id);
      if (!was) {
        if (visible && row.entrance !== false) {
          const stagger = Math.min(arrivals++ * 25, 150);
          fadeIn(el, reduced ? 0 : 8, FADE_IN_DELAY_MS + stagger);
        }
        continue;
      }

      if (!visible && !was.visible) continue;
      const shift = was.top - top;
      if (Math.abs(shift) < 1 && was.opacity === 1) continue;

      if (!reduced && Math.abs(shift) <= MAX_GLIDE_PX) {
        el.animate(
          [
            { transform: `translateY(${shift}px)`, opacity: was.opacity },
            { transform: "none", opacity: 1 },
          ],
          { duration: GLIDE_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
        );
      } else {
        if (was.visible) this.fadeOut(was);
        // From the side it came from: the hint of a journey, not the journey.
        fadeIn(el, reduced ? 0 : Math.sign(shift) * 16, FADE_IN_DELAY_MS);
      }
    }

    const ids = new Set(rows.map((row) => row.id));
    for (const [id, was] of before)
      if (!ids.has(id) && was.visible) this.fadeOut(was);
  }

  /** Leaves a picture of the row where it was, fading over the new layout. */
  private fadeOut({ el, top, height, opacity }: Before) {
    const ghost = el.cloneNode(true) as HTMLElement;
    ghost.className = "";
    ghost.style.cssText += `position:absolute;left:0;right:0;top:${top}px;height:${height}px`;
    // Decoded already, so paint it with the ghost and not a frame later.
    for (const img of ghost.querySelectorAll("img")) img.decoding = "sync";
    this.ghosts.current!.append(ghost);
    ghost.animate([{ opacity }, { opacity: 0 }], {
      duration: FADE_OUT_MS,
      easing: "ease-out",
      fill: "forwards",
    }).onfinish = () => ghost.remove();
  }

  render() {
    return (
      <div style={{ position: "relative" }}>
        <div
          ref={this.ghosts}
          aria-hidden
          inert
          style={{ position: "absolute", inset: 0 }}
        />
        {/* Positioned, so the rows paint over the ghosts. */}
        <div ref={this.list} style={{ position: "relative" }}>
          {this.props.rows.map((row) => {
            const index = this.first.get(row.id);
            return (
              <div
                key={row.id}
                ref={(el) => {
                  if (!el) return;
                  this.els.set(row.id, el);
                  return () => {
                    this.els.delete(row.id);
                  };
                }}
                // A first row that left and came back has the class too, but
                // componentDidUpdate cancels it in favour of a normal arrival.
                className={index === undefined ? undefined : "row-enter"}
                style={{
                  paddingBottom: this.props.gap ?? "var(--space-3)",
                  animationDelay:
                    index === undefined
                      ? undefined
                      : `${Math.min(index * 50, 400)}ms`,
                }}
              >
                {row.node}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
}

function fadeIn(el: HTMLElement, fromY: number, delay: number) {
  el.animate(
    [
      { opacity: 0, transform: `translateY(${fromY}px)` },
      { opacity: 1, transform: "none" },
    ],
    { duration: FADE_IN_MS, delay, easing: "ease-out", fill: "backwards" }
  );
}
