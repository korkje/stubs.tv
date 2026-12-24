"use client";

import { useCallback, useState } from "react";
import { Box, Button, Dialog, Flex, Text, TextField } from "@radix-ui/themes";
import { ChevronDownIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { formatDate } from "@/lib/format";
import { choose, findEpisodes, firstChoices } from "@/lib/import/episodes";
import { count, withoutName } from "@/lib/import/inbox-text";
import type { ShowChoice, ShowEpisode, ShowLine } from "@/lib/import/types";

const seasonName = (season: number) =>
  season === 0 ? "Specials" : `Season ${season}`;

/**
 * Settles all the lines of one show in one go: each beside its episode, with
 * those we could place filled in.
 */
export function EpisodePicker({
  choice: { show, lines, episodes },
  busy,
  failed,
  onAdd,
  onOther,
  onClose,
}: {
  choice: ShowChoice;
  busy: boolean;
  failed?: string;
  onAdd: (picks: { id: number; season: number; number: number }[]) => void;
  /** It is another show after all. */
  onOther: () => void;
  onClose: () => void;
}) {
  const [choices, setChoices] = useState(() => firstChoices(lines));
  const [picking, setPicking] = useState<ShowLine | null>(null);
  const byKey = new Map(episodes.map((episode) => [episode.key, episode]));

  const picks = lines.flatMap(({ id }) => {
    const episode = byKey.get(choices[id].episode ?? "");
    return episode
      ? [{ id, season: episode.season, number: episode.number }]
      : [];
  });
  const open = lines.length - picks.length;

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content maxWidth="560px" size="3">
        <Dialog.Title mb="1">{show.name}</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="3">
          {lines.length === 1
            ? "Which episode was this?"
            : "Which episodes were these? Pick one, and the open lines after it follow in order."}
        </Dialog.Description>
        <Box aria-busy={busy}>
          {lines.map((line) => {
            const chosen = byKey.get(choices[line.id].episode ?? "");
            const title = withoutName(line.title, false);
            return (
              <Flex
                key={line.id}
                className="inbox-line"
                direction={{ initial: "column", sm: "row" }}
                gap={{ initial: "1", sm: "4" }}
                align={{ sm: "center" }}
              >
                <Box flexGrow="1" flexBasis="0" minWidth="0">
                  <Text as="div" size="2">
                    {title}
                  </Text>
                  {line.watchedOn && (
                    <Text as="div" size="1" color="gray">
                      {formatDate(line.watchedOn)}
                    </Text>
                  )}
                </Box>
                <Box flexGrow="1" flexBasis="0" minWidth="0">
                  <Button
                    className="episode-button"
                    variant={chosen ? "surface" : "soft"}
                    color="gray"
                    highContrast={chosen !== undefined}
                    disabled={busy}
                    aria-label={`${chosen ? episodeName(chosen, true) : "Pick an episode"}, for ${title}`}
                    onClick={() => setPicking(line)}
                  >
                    <span>
                      {chosen ? episodeName(chosen, true) : "Pick an episode"}
                    </span>
                    <ChevronDownIcon />
                  </Button>
                </Box>
              </Flex>
            );
          })}
        </Box>
        <Box className="episode-picker-end">
          {failed ? (
            <Text as="p" size="2" color="red" mb="3" role="alert">
              {failed}
            </Text>
          ) : (
            open > 0 &&
            picks.length > 0 && (
              <Text as="p" size="1" color="gray" mb="3">
                {count(open, "line")} without an episode will wait in the inbox.
              </Text>
            )
          )}
          <Flex justify="between" gap="3">
            <Button
              variant="soft"
              color="gray"
              disabled={busy}
              onClick={onOther}
            >
              Another show
            </Button>
            <Flex gap="3">
              <Dialog.Close>
                <Button variant="soft" color="gray">
                  Cancel
                </Button>
              </Dialog.Close>
              <Button
                loading={busy}
                disabled={picks.length === 0}
                onClick={() => onAdd(picks)}
              >
                Add {picks.length || ""}
              </Button>
            </Flex>
          </Flex>
        </Box>
        {picking && (
          <EpisodeList
            line={picking}
            episodes={episodes}
            chosen={choices[picking.id].episode}
            onPick={(key) => {
              setChoices((before) =>
                choose(before, lines, episodes, picking.id, key)
              );
              setPicking(null);
            }}
            onClose={() => setPicking(null)}
          />
        )}
      </Dialog.Content>
    </Dialog.Root>
  );
}

/** The show's episodes, for one line. Some shows have a thousand. */
function EpisodeList({
  line,
  episodes,
  chosen,
  onPick,
  onClose,
}: {
  line: ShowLine;
  episodes: ShowEpisode[];
  chosen: string | null;
  onPick: (key: string | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const found = findEpisodes(episodes, query);
  const seasons = [...new Set(found.map(({ season }) => season))];

  // Opens at the episode it has, or else at the season the line names.
  // A callback, since a dialog's content is mounted after its effects ran.
  const start = useCallback(
    (list: HTMLDivElement | null) => {
      const at =
        list?.querySelector<HTMLElement>("[aria-pressed=true]") ??
        list?.querySelector<HTMLElement>(`[data-season="${line.season}"]`);
      // Below the season's name, which stays at the top.
      if (at) list!.scrollTop = at.offsetTop - (at.dataset.season ? 0 : 40);
    },
    [line.season]
  );

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        maxWidth="480px"
        size="3"
        // The keyboard would cover the list on a phone.
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <Dialog.Title size="4" mb="1">
          {withoutName(line.title, false)}
        </Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="3">
          {line.watchedOn
            ? `Watched ${formatDate(line.watchedOn)}`
            : "Which episode was this?"}
        </Dialog.Description>
        <TextField.Root
          size="3"
          type="search"
          aria-label="Search the episodes"
          placeholder="Name or number, like S2 E5"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        >
          <TextField.Slot>
            <MagnifyingGlassIcon />
          </TextField.Slot>
        </TextField.Root>
        <Box className="picker-results episode-list" mt="3" ref={start}>
          {seasons.map((season) => (
            <div key={season} data-season={season}>
              <Text as="div" size="1" color="gray" className="episode-season">
                {seasonName(season)}
              </Text>
              {found
                .filter((episode) => episode.season === season)
                .map((episode) => (
                  <button
                    key={episode.key}
                    type="button"
                    className="picker-hit"
                    aria-pressed={episode.key === chosen}
                    onClick={() => onPick(episode.key)}
                  >
                    <Text size="2">{episodeName(episode, false)}</Text>
                    {episode.taken && (
                      <Text size="1" color="gray" ml="auto">
                        Matched already
                      </Text>
                    )}
                  </button>
                ))}
            </div>
          ))}
          {found.length === 0 && (
            <Text as="p" size="2" color="gray" my="4">
              Nothing found.
            </Text>
          )}
        </Box>
        <Flex justify="end" gap="3" mt="4">
          {chosen !== null && (
            <Button variant="soft" color="gray" onClick={() => onPick(null)}>
              Clear
            </Button>
          )}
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

/** "S2 E3 · Salt", or without the season below its heading. */
function episodeName(
  { season, number, name }: ShowEpisode,
  withSeason: boolean
): string {
  const code = withSeason ? `S${season} E${number}` : `E${number}`;
  return name ? `${code} · ${name}` : code;
}
