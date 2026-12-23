"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Flex, IconButton, Spinner, TextField } from "@radix-ui/themes";
import { Cross2Icon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { restartPage } from "@/components/PageSlot";
import { SearchLayer } from "@/components/search/SearchLayer";
import { useSearch } from "@/components/search/useSearch";

/** Present in the URL while search is open, holding the query. */
const PARAM = "search";

/** This page's URL with search open on `query`, or closed (null). */
function searchUrl(query: string | null): string {
  const url = new URL(window.location.href);
  if (query === null) url.searchParams.delete(PARAM);
  else url.searchParams.set(PARAM, query);
  return url.pathname + url.search;
}

/**
 * The row inside the app's fixed header: logo and links, the search button,
 * the account menu. Search takes the screen over from here: the field grows
 * out of its button until it is the whole bar, and the bar grows downwards,
 * first to the recent titles and then to a screen of results. Closing it
 * leaves you exactly where you were.
 *
 * Being open is a history entry, so the phone's back gesture closes it, and
 * going back from a title opened here returns to the results. Those entries
 * are made with the History API: the page underneath is the same one, and
 * must not be rendered again.
 */
export function NavBar({
  children,
  menu,
}: {
  children: React.ReactNode;
  menu: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get(PARAM);

  const [open, setOpen] = useState(param !== null);
  const [draft, setDraft] = useState(param ?? "");
  const [urgent, setUrgent] = useState(param !== null);

  // Follow the URL when it is what changed: back, forward, a link. Adjusting
  // during render, like the library toolbar, so the old state never paints.
  // The draft survives closing, for coming back to it from a title.
  const place = `${pathname} ${param !== null}`;
  const [lastPlace, setLastPlace] = useState(place);
  if (place !== lastPlace) {
    setLastPlace(place);
    if (open !== (param !== null)) {
      setOpen(param !== null);
      if (param !== null) {
        setDraft(param);
        setUrgent(true);
      }
    }
  }

  const query = draft.trim();
  const { state, pending } = useSearch(query, open, urgent);

  const barRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** Whether the entry before this one is the same page with search closed. */
  const pushed = useRef(false);

  // flushSync, because iOS only raises the keyboard for a focus() inside the
  // tap that asked for it, and the field cannot take focus until the render
  // that opens it has lifted `inert`.
  const show = () => {
    flushSync(() => {
      setOpen(true);
      setDraft("");
    });
    // Safari would scroll the page to show the field, which is on screen
    // already.
    inputRef.current?.focus({ preventScroll: true });
    window.history.pushState(null, "", searchUrl(""));
    pushed.current = true;
  };

  const hide = (byKey = false) => {
    flushSync(() => setOpen(false));
    if (pushed.current) window.history.back();
    else window.history.replaceState(null, "", searchUrl(null));
    pushed.current = false;
    // Coming from a text field it would show its focus ring, tapped or not.
    const options = { preventScroll: true, focusVisible: byKey };
    buttonRef.current?.focus(options);
  };

  // The answered query goes in the URL, for coming back to it.
  const answered = open && param !== null && !pending ? query : null;
  useEffect(() => {
    if (answered !== null && answered !== param)
      window.history.replaceState(null, "", searchUrl(answered));
  }, [answered, param]);

  // While it is open the page below is out of reach: no focus, no scrolling.
  useEffect(() => {
    if (!open) return;
    const header = barRef.current?.closest("header");
    const page = [...(header?.parentElement?.children ?? [])].filter(
      (el): el is HTMLElement => el !== header && el instanceof HTMLElement
    );
    const root = document.documentElement;
    page.forEach((el) => (el.inert = true));
    root.style.overflow = "hidden";
    return () => {
      page.forEach((el) => (el.inert = false));
      root.style.overflow = "";
    };
  }, [open]);

  // Something followed or marked in the results: bring the page below up to
  // date once it is back in view. A page navigated to is fresh by itself.
  const [, startTransition] = useTransition();
  const changedOn = useRef<string | null>(null);
  useEffect(() => {
    if (open || changedOn.current === null) return;
    const same = changedOn.current === pathname;
    changedOn.current = null;
    if (!same) return;
    startTransition(() => {
      router.refresh();
      startTransition(restartPage);
    });
  }, [open, pathname, router]);

  // "/" opens it from anywhere, unless the key is being typed somewhere or a
  // dialog has the page.
  useEffect(() => {
    if (open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey)
        return;
      const target = event.target as HTMLElement;
      if (
        target.isContentEditable ||
        target.closest("input, textarea, select, [role=dialog], [role=alertdialog]")
      )
        return;
      event.preventDefault();
      show();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Opened by a link instead of the button. On a phone this focus would come
  // too late to raise the keyboard and just look broken, so it is for devices
  // with a fine pointer.
  const wantsFocus = open && param === "";
  useEffect(() => {
    if (wantsFocus && window.matchMedia("(pointer: fine)").matches)
      inputRef.current?.focus({ preventScroll: true });
  }, [wantsFocus]);

  return (
    <div
      ref={barRef}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") hide(true);
      }}
    >
      <Flex align="center" position="relative" height="var(--space-7)">
        <Flex
          align="center"
          justify="between"
          gap="3"
          flexGrow="1"
          minWidth="0"
          className="nav-content"
          inert={open}
        >
          {children}
          <Flex align="center" gap="4" flexShrink="0">
            <IconButton
              ref={buttonRef}
              type="button"
              size="3"
              variant="ghost"
              color="gray"
              highContrast
              radius="full"
              className="nav-target"
              aria-label="Search movies and TV shows"
              aria-expanded={open}
              onClick={show}
            >
              <MagnifyingGlassIcon width="20" height="20" />
            </IconButton>
            {menu}
          </Flex>
        </Flex>

        <form
          role="search"
          className="nav-search"
          data-open={open}
          inert={!open}
          onSubmit={(event) => {
            event.preventDefault();
            setUrgent(true);
            // Puts the phone's keyboard away, off the results.
            inputRef.current?.blur();
          }}
        >
          <TextField.Root
            ref={inputRef}
            name="q"
            value={draft}
            onChange={(event) => {
              setDraft(event.currentTarget.value);
              setUrgent(false);
            }}
            placeholder="Movies and TV shows"
            aria-label="Search movies and TV shows"
            autoComplete="off"
            enterKeyHint="search"
            // 16px text: anything smaller makes iOS Safari zoom in on focus.
            size="3"
          >
            <TextField.Slot>
              <Spinner loading={pending}>
                <MagnifyingGlassIcon height="18" width="18" />
              </Spinner>
            </TextField.Slot>
            <TextField.Slot side="right">
              <IconButton
                type="button"
                size="2"
                variant="ghost"
                color="gray"
                className="nav-target"
                aria-label="Close search"
                onClick={() => hide()}
              >
                <Cross2Icon height="18" width="18" />
              </IconButton>
            </TextField.Slot>
          </TextField.Root>
        </form>
      </Flex>

      <SearchLayer
        open={open}
        state={state}
        pending={pending}
        onChange={() => {
          changedOn.current = pathname;
        }}
        onScroll={() => inputRef.current?.blur()}
        onClose={() => hide()}
      />
    </div>
  );
}
