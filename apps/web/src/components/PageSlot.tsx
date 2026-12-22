"use client";

import { Fragment, useSyncExternalStore } from "react";

let version = 0;
const listeners = new Set<() => void>();

/** Starts the current page over. The feed and the library hold their rows in
 *  client state and ignore a refreshed server render (ADR-0012), so a change
 *  made on top of them, in the search layer, needs this to show. */
export function restartPage() {
  version++;
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

/** Holds the page in the app layout. */
export function PageSlot({ children }: { children: React.ReactNode }) {
  const key = useSyncExternalStore(
    subscribe,
    () => version,
    () => 0
  );
  return <Fragment key={key}>{children}</Fragment>;
}
