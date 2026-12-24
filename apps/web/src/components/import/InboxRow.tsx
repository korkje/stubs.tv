"use client";

import { useState } from "react";
import { Box, Flex, IconButton, Text } from "@radix-ui/themes";
import { ChevronDownIcon, Cross2Icon } from "@radix-ui/react-icons";
import { Collapse } from "@/components/Collapse";
import { Poster } from "@/components/Poster";
import { formatDate } from "@/lib/format";
import { getInboxLines } from "@/lib/import/inbox-actions";
import { count, withoutName } from "@/lib/import/inbox-text";
import type { InboxBundle, InboxLine } from "@/lib/import/types";

/** Lines shown at most. More than any show has, but a file can hold anything. */
const MAX_LINES = 500;

/**
 * One question of the inbox: what it is about, what can be done, and the
 * lines behind it, which are fetched when it is opened.
 */
export function InboxRow({
  jobId,
  bundle,
  name,
  children,
  posterUrl,
  actions,
  busy,
  onLeaveOut,
}: {
  jobId: number;
  bundle: InboxBundle;
  name: string;
  /** Under the name. */
  children: React.ReactNode;
  /** Undefined for no picture at all, null for a missing one. */
  posterUrl?: string | null;
  actions?: React.ReactNode;
  busy: boolean;
  /** Leaves out one line. */
  onLeaveOut: (rowId: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<InboxLine[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [lastIds, setLastIds] = useState(bundle.ids.length);

  const load = async () => {
    try {
      setFailed(false);
      setLines(await getInboxLines(jobId, bundle.id));
    } catch {
      setFailed(true);
    }
  };
  // More of it can have been matched since it was opened.
  if (bundle.ids.length > lastIds) {
    setLastIds(bundle.ids.length);
    setLines(null);
    setOpen(false);
  }

  const waiting = new Set(bundle.ids);
  const shown = (lines ?? []).filter((line) => waiting.has(line.id));
  const canOpen = bundle.lines > 1;

  return (
    <Box className="inbox-row" aria-busy={busy}>
      <Flex gap="3" align="start" wrap={{ initial: "wrap", sm: "nowrap" }}>
        <Flex gap="3" align="start" flexGrow="1" minWidth="0" flexBasis="260px">
          {posterUrl !== undefined && (
            <Poster url={posterUrl} alt="" width={36} />
          )}
          <Box minWidth="0">
            <Text as="div" size="2" weight="medium">
              {name}
            </Text>
            <Text as="div" size="1" color="gray">
              {children}
            </Text>
            {canOpen && (
              <Box mt="1">
                <button
                  type="button"
                  className="card-toggle"
                  aria-expanded={open}
                  aria-label={`${open ? "Hide details" : "Details"}, ${name}`}
                  onClick={() => {
                    setOpen(!open);
                    if (!open && !lines) void load();
                  }}
                >
                  {open ? "Hide details" : "Details"}
                  <ChevronDownIcon
                    className="card-toggle-chevron"
                    aria-hidden
                  />
                </button>
              </Box>
            )}
          </Box>
        </Flex>
        {actions && (
          <Flex gap="2" flexShrink="0" align="center" wrap="wrap">
            {actions}
          </Flex>
        )}
      </Flex>

      <Collapse>
        {open && (
          <Box pt="2">
            {failed ? (
              <Text as="p" size="2" color="red">
                Could not load these. Close and open to try again.
              </Text>
            ) : !lines ? (
              <Text as="p" size="1" color="gray">
                Loading…
              </Text>
            ) : (
              shown.slice(0, MAX_LINES).map((line) => (
                <Flex
                  key={line.id}
                  className="inbox-line"
                  gap="3"
                  align="start"
                >
                  <Box flexGrow="1" minWidth="0">
                    <Text as="div" size="2">
                      {line.matched ?? withoutName(line.title, false)}
                    </Text>
                    <Text as="div" size="1" color="gray">
                      {[
                        line.watchedOn && formatDate(line.watchedOn),
                        // What we were told, wherever we aren't sure.
                        bundle.match === "check" &&
                          line.matched &&
                          `“${withoutName(line.title, false)}”`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </Box>
                  <IconButton
                    size="1"
                    variant="ghost"
                    color="gray"
                    disabled={busy}
                    aria-label={`Leave out ${line.matched ?? line.title}`}
                    onClick={() => onLeaveOut(line.id)}
                  >
                    <Cross2Icon />
                  </IconButton>
                </Flex>
              ))
            )}
            {shown.length > MAX_LINES && (
              <Text as="p" size="1" color="gray" mt="2">
                And {count(shown.length - MAX_LINES, "more line")}.
              </Text>
            )}
          </Box>
        )}
      </Collapse>
    </Box>
  );
}
