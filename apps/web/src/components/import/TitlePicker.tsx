"use client";

import { useState } from "react";
import { Box, Button, Dialog, Flex, Text, TextField } from "@radix-ui/themes";
import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { Poster } from "@/components/Poster";
import { useSearch } from "@/components/search/useSearch";
import type { SearchHit } from "@/lib/search/types";

/**
 * Finds the show or film that some imported lines are. `onPick` closes it, or
 * keeps it open with something to say about the choice (`children`).
 */
export function TitlePicker({
  title,
  description,
  suggestion,
  kind,
  busy,
  onPick,
  onClose,
  children,
}: {
  title: string;
  description: string;
  /** Searched for right away. */
  suggestion: string;
  /** Leave out to offer both. */
  kind?: SearchHit["kind"];
  busy: boolean;
  onPick: (hit: SearchHit) => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const [query, setQuery] = useState(suggestion);
  const wanted = query.trim();
  const { state, pending } = useSearch(wanted, true, wanted === suggestion);
  const hits = (state?.hits ?? []).filter((hit) => !kind || hit.kind === kind);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content maxWidth="480px" size="3">
        <Dialog.Title mb="1">{title}</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">
          {description}
        </Dialog.Description>
        <TextField.Root
          size="3"
          type="search"
          aria-label="Search"
          placeholder={kind === "series" ? "Search for a show" : "Search"}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        >
          <TextField.Slot>
            <MagnifyingGlassIcon />
          </TextField.Slot>
        </TextField.Root>
        {children}
        <Box className="picker-results" mt="3" aria-busy={pending || busy}>
          {hits.map((hit) => (
            <button
              key={`${hit.kind}-${hit.id}`}
              type="button"
              className="picker-hit"
              disabled={busy}
              onClick={() => onPick(hit)}
            >
              <Poster url={hit.posterUrl} alt="" width={32} />
              <Box minWidth="0">
                <Text as="div" size="2" weight="medium">
                  {hit.name}
                </Text>
                <Text as="div" size="1" color="gray">
                  {[!kind && (hit.kind === "series" ? "TV" : "Movie"), hit.year]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </Box>
            </button>
          ))}
          {hits.length === 0 && (
            <Text as="p" size="2" color="gray" my="4">
              {state?.failed === "limited"
                ? "That was a lot of searches. Wait a minute, then try again."
                : state?.failed
                  ? "The search didn’t work. Try again."
                  : pending
                    ? "Searching…"
                    : state
                      ? "Nothing found."
                      : ""}
            </Text>
          )}
        </Box>
        <Flex justify="end" mt="4">
          <Dialog.Close>
            <Button variant="soft" color="gray">
              Cancel
            </Button>
          </Dialog.Close>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
