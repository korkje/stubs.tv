"use client";

import { useState } from "react";
import { Box, Text } from "@radix-ui/themes";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import { Collapse } from "@/components/Collapse";
import { formatDate } from "@/lib/format";
import { getInboxLines } from "@/lib/import/inbox-actions";
import { count } from "@/lib/import/inbox-text";
import type { InboxLine } from "@/lib/import/types";

/** Lines shown at most. */
const MAX_LINES = 500;

/** What an import has that was in the library before it, fetched on opening. */
export function SeenLines({ jobId, seen }: { jobId: number; seen: number }) {
  const [open, setOpen] = useState(false);
  /** With the count they were fetched at: more can turn up while matching. */
  const [loaded, setLoaded] = useState<{ at: number; lines: InboxLine[] }>();
  const [failed, setFailed] = useState(false);

  const toggle = async () => {
    setOpen(!open);
    if (open || loaded?.at === seen) return;
    try {
      setFailed(false);
      setLoaded({ at: seen, lines: await getInboxLines(jobId, null) });
    } catch {
      setFailed(true);
    }
  };

  return (
    <Box mt="1">
      <Text as="p" size="2" color="gray">
        {count(seen, "title was", "titles were")} in your library already, and{" "}
        {seen === 1 ? "keeps its" : "keep their"} date.
      </Text>
      <button
        type="button"
        className="card-toggle"
        aria-expanded={open}
        onClick={toggle}
      >
        {open ? "Hide them" : "Show them"}
        <ChevronDownIcon className="card-toggle-chevron" aria-hidden />
      </button>
      <Collapse>
        {open && (
          <Box pt="2">
            {failed ? (
              <Text as="p" size="2" color="red">
                Could not load these. Close and open to try again.
              </Text>
            ) : !loaded ? (
              <Text as="p" size="1" color="gray">
                Loading…
              </Text>
            ) : (
              loaded.lines.slice(0, MAX_LINES).map((line) => (
                <Box key={line.id} className="inbox-line">
                  <Text as="div" size="2">
                    {line.matched ?? line.title}
                  </Text>
                  {line.watchedOn && (
                    <Text as="div" size="1" color="gray">
                      {formatDate(line.watchedOn)} in the file
                    </Text>
                  )}
                </Box>
              ))
            )}
            {loaded && loaded.lines.length > MAX_LINES && (
              <Text as="p" size="1" color="gray" mt="2">
                And {count(loaded.lines.length - MAX_LINES, "more title")}.
              </Text>
            )}
          </Box>
        )}
      </Collapse>
    </Box>
  );
}
