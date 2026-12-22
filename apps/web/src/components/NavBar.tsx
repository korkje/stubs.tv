"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Flex, IconButton, Spinner, TextField } from "@radix-ui/themes";
import { Cross2Icon, MagnifyingGlassIcon } from "@radix-ui/react-icons";

const SEARCH_PATH = "/app/search";

/**
 * The row inside the app's fixed header: logo and links, the search button,
 * the account menu — and a search field that grows out of its button until it
 * is the whole bar. Searching is a detour from wherever you are, so it starts
 * there instead of on a page of its own; only the results are a page.
 *
 * On that page the bar starts out open, holding the query: it is the page's
 * search field, and there is no second one.
 *
 * It searches on Enter, not per keystroke. Every search is a call to the
 * metadata provider and an ID for each hit (ingest.ts), which is far too much
 * to spend on half a word.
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
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const onSearchPage = pathname === SEARCH_PATH;
  const query = onSearchPage ? (params.get("q") ?? "") : "";

  const [open, setOpen] = useState(onSearchPage);
  const [draft, setDraft] = useState(query);

  // Arriving somewhere resets the bar: open with the query on the results,
  // closed and empty anywhere else. Adjusting during render, like the library
  // toolbar, so the old state never paints on the new page.
  const place = `${pathname}?${query}`;
  const [lastPlace, setLastPlace] = useState(place);
  if (place !== lastPlace) {
    setLastPlace(place);
    setOpen(onSearchPage);
    setDraft(query);
  }

  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // flushSync, because iOS only raises the keyboard for a focus() inside the
  // tap that asked for it, and the field cannot take focus until the render
  // that opens it has lifted `inert`.
  const show = () => {
    flushSync(() => setOpen(true));
    inputRef.current?.select();
    inputRef.current?.focus();
  };

  const hide = () => {
    flushSync(() => setOpen(false));
    buttonRef.current?.focus({ preventScroll: true });
  };

  // "/" opens it from anywhere, unless the key is being typed somewhere or a
  // dialog has the page.
  useEffect(() => {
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
  }, []);

  // An empty search page is only good for typing. On a phone this focus would
  // come too late to raise the keyboard and just look broken, so it is for
  // devices with a fine pointer.
  const wantsFocus = onSearchPage && query === "";
  useEffect(() => {
    if (wantsFocus && window.matchMedia("(pointer: fine)").matches)
      inputRef.current?.focus();
  }, [wantsFocus]);

  return (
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
          const q = draft.trim();
          if (!q) return;
          // Puts the phone's keyboard away, off the results.
          inputRef.current?.blur();
          startTransition(() =>
            router.push(`${SEARCH_PATH}?q=${encodeURIComponent(q)}`)
          );
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") hide();
        }}
        onBlur={(event) => {
          // Clicking away from an untouched field means never mind.
          if (
            !onSearchPage &&
            !draft &&
            !event.currentTarget.contains(event.relatedTarget)
          )
            setOpen(false);
        }}
      >
        <TextField.Root
          ref={inputRef}
          name="q"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          placeholder="Movies and TV shows"
          aria-label="Search movies and TV shows"
          autoComplete="off"
          enterKeyHint="search"
          // 16px text: anything smaller makes iOS Safari zoom in on focus.
          size="3"
        >
          <TextField.Slot>
            <Spinner loading={isPending}>
              <MagnifyingGlassIcon height="18" width="18" />
            </Spinner>
          </TextField.Slot>
          <TextField.Slot side="right">
            <IconButton
              type="button"
              size="2"
              variant="ghost"
              color="gray"
              aria-label="Close search"
              onClick={hide}
            >
              <Cross2Icon height="18" width="18" />
            </IconButton>
          </TextField.Slot>
        </TextField.Root>
      </form>
    </Flex>
  );
}
