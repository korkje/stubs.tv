"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  Box,
  Button,
  Checkbox,
  Flex,
  Heading,
  Progress,
  Text,
  VisuallyHidden,
} from "@radix-ui/themes";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Poster } from "@/components/Poster";
import { formatDay } from "@/lib/format";
import {
  addImportRows,
  addRun,
  answerShow,
  dropImportRows,
  followFromImport,
  getInbox,
  openShow,
  pickFilm,
  tryRun,
} from "@/lib/import/inbox-actions";
import {
  count,
  datesText,
  list,
  number,
  searchName,
  seasonsText,
  sentName,
  whyText,
} from "@/lib/import/inbox-text";
import type { Inbox, InboxBundle, ShowChoice } from "@/lib/import/types";
import type { SearchHit } from "@/lib/search/types";
import { AgentHelp } from "./AgentHelp";
import { EpisodePicker } from "./EpisodePicker";
import { InboxRow } from "./InboxRow";
import { SeenLines } from "./SeenLines";
import { TitlePicker } from "./TitlePicker";
import { UndoImport } from "./UndoImport";

const POLL_MS = 5_000;
/** Questions shown before "Show all". */
const FIRST = 12;
const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_DAYS = 90;

const FAILED = "That didn’t work. Try again.";

/** What the title search was opened for. */
interface Picking {
  bundle: InboxBundle;
  /** A run is tried first, and only added when its seasons fit. */
  fit?: { hit: SearchHit; fits: number; of: number; seasons: number[] } | null;
  message?: string;
  /** The show is known, and its lines are being given their episodes. */
  choice?: ShowChoice;
}

/**
 * The inbox of one import: what was found, waiting for an answer. It holds its
 * own state and every answer brings the next one (ADR-0012). While the worker
 * is still matching, it fills up by itself.
 */
export function ImportInbox({
  initial,
  timeZone,
  willEmail,
}: {
  initial: Inbox;
  timeZone: string | null;
  willEmail: boolean;
}) {
  const router = useRouter();
  const [inbox, setInbox] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [picking, setPicking] = useState<Picking | null>(null);
  const { jobId, bundles, tally, added } = inbox;
  const matching = inbox.status === "queued" || inbox.status === "running";

  useEffect(() => {
    if (!matching || busy) return;
    let current = true;
    const timer = setInterval(async () => {
      try {
        const next = await getInbox(jobId);
        if (next && current) setInbox(next);
      } catch {
        // The next tick tries again.
      }
    }, POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [matching, busy, jobId]);

  // The dot on the menu is the layout's. This page keeps its own state.
  const lastStatus = useRef(inbox.status);
  useEffect(() => {
    if (inbox.status === lastStatus.current) return;
    lastStatus.current = inbox.status;
    router.refresh();
  }, [inbox.status, router]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 7_000);
    return () => clearTimeout(timer);
  }, [note]);

  /** Runs one answer. `key` is what it is about, for its button. */
  const answer = async (key: string, run: () => Promise<Inbox | null>) => {
    setBusy(key);
    setNote(null);
    try {
      const next = await run();
      if (next) setInbox(next);
      else setNote("This import is gone. It may have been undone elsewhere.");
      return true;
    } catch {
      setNote(FAILED);
      return false;
    } finally {
      setBusy(null);
    }
  };
  const add = (b: InboxBundle) =>
    answer(b.id, () => addImportRows(jobId, b.ids));
  const leaveOut = (b: InboxBundle) =>
    answer(b.id, () => dropImportRows(jobId, b.ids));
  const leaveOutLine = (b: InboxBundle) => (rowId: number) =>
    answer(b.id, () => dropImportRows(jobId, [rowId]));

  const pick = async (hit: SearchHit) => {
    const { bundle } = picking!;
    if (bundle.match === "nameless") {
      setBusy(bundle.id);
      try {
        const fit = await tryRun(jobId, bundle.id, hit.id);
        if (fit && "refused" in fit)
          setPicking({ bundle, message: fit.refused });
        else if (fit) setPicking({ bundle, fit: { hit, ...fit } });
        else
          setPicking({
            bundle,
            message: `The seasons of ${hit.name} don’t fit these.`,
          });
      } catch {
        setPicking({ bundle, message: FAILED });
      } finally {
        setBusy(null);
      }
      return;
    }
    if (hit.kind === "movie") {
      if (await answer(bundle.id, () => pickFilm(jobId, bundle.ids, hit.id)))
        setPicking(null);
      return;
    }
    await open(bundle, hit.id);
  };

  /** Shows a bundle's lines beside the episodes of a show. */
  const open = async (bundle: InboxBundle, seriesId: number) => {
    setBusy(bundle.id);
    setNote(null);
    // Without the search open there is no other place to say it.
    const refuse = (message: string) =>
      picking ? setPicking({ bundle, message }) : setNote(message);
    try {
      const choice = await openShow(jobId, bundle.id, seriesId);
      if (!choice) refuse(FAILED);
      else if ("refused" in choice) refuse(choice.refused);
      else if (choice.episodes.length === 0)
        refuse(`We don’t know any episodes of ${choice.show.name}.`);
      else setPicking({ bundle, choice });
    } catch {
      refuse(FAILED);
    } finally {
      setBusy(null);
    }
  };

  const byAgent = bundles.filter((b) => b.id.startsWith("agent-"));
  const agentTitles = byAgent.reduce((sum, b) => sum + b.titles, 0);
  const by = (match: InboxBundle["match"]) =>
    bundles.filter((b) => b.match === match && !byAgent.includes(b));
  // Those without a name only the user can know.
  const openLines = [...by("check"), ...by("not-found")].reduce(
    (sum, b) => sum + b.lines,
    0
  );
  // The films come last, whatever their number.
  const sure = by("sure").sort(
    (a, b) => Number(a.id === "films") - Number(b.id === "films")
  );
  const sureTitles = sure.reduce((sum, b) => sum + b.titles, 0);
  const total = Object.values(tally).reduce((sum, n) => sum + n, 0);
  const pending = tally.pending ?? 0;
  const deletedOn = new Date(
    Date.parse(inbox.createdAt) + KEEP_DAYS * DAY_MS
  ).toISOString();

  const button = (
    b: InboxBundle,
    label: string,
    onClick: () => void,
    primary = false
  ) => (
    <Button
      size={{ initial: "2", sm: "1" }}
      variant="soft"
      color={primary ? undefined : "gray"}
      disabled={busy !== null}
      onClick={onClick}
    >
      {label}
      <VisuallyHidden>, {b.series?.name ?? sentName(b)}</VisuallyHidden>
    </Button>
  );
  const row = (b: InboxBundle) => ({
    jobId,
    bundle: b,
    busy: busy === b.id,
    onLeaveOut: leaveOutLine(b),
  });

  return (
    <Flex direction="column" gap="6">
      <Flex justify="between" align="start" gap="4">
        <Box minWidth="0">
          <Heading size="6">{inbox.source}</Heading>
          <Text as="p" size="2" color="gray" mt="1">
            Imported {formatDay(inbox.createdAt, timeZone)},{" "}
            {count(inbox.counts.rows, "line")}
            {inbox.counts.repeats > 0 &&
              `. Another ${number(inbox.counts.repeats)} had been imported before`}
          </Text>
        </Box>
        <UndoImport jobId={jobId} added={added} />
      </Flex>

      {matching && (
        <Flex direction="column" gap="2">
          <Progress
            value={total > 0 ? ((total - pending) / total) * 100 : 0}
            size="2"
            aria-label="Looking up titles"
          />
          <Text as="p" size="2" color="gray">
            Looking up titles. A long history takes about 20 minutes, and you
            can close this page. What we find shows up here as we go.
            {willEmail && " We’ll email you when it’s done."}
          </Text>
        </Flex>
      )}

      {(added > 0 || (tally.seen ?? 0) > 0) && (
        <Box>
          {added > 0 && (
            <Text as="p" size="3">
              {count(added, "title")} added to your library.
            </Text>
          )}
          {tally.seen ? <SeenLines jobId={jobId} seen={tally.seen} /> : null}
        </Box>
      )}

      {sure.length > 0 && (
        <Section
          title="Ready to add"
          text="The names match, so these can go straight in. Look through them first if others use your account."
          items={sure}
          action={
            <Button
              size="3"
              loading={busy === "sure"}
              disabled={busy !== null}
              onClick={() => answer("sure", () => addImportRows(jobId, null))}
            >
              Add {sureTitles === 1 ? "it" : `all ${number(sureTitles)}`}
            </Button>
          }
        >
          {(b) =>
            b.id === "films" ? (
              <InboxRow
                {...row(b)}
                name={count(b.titles, "movie")}
                actions={button(b, "Leave out", () => leaveOut(b))}
              >
                {datesText(b.first, b.last)}
              </InboxRow>
            ) : (
              <InboxRow
                {...row(b)}
                name={b.series?.name ?? sentName(b)}
                posterUrl={b.series?.posterUrl ?? null}
                actions={button(b, "Leave out", () => leaveOut(b))}
              >
                {count(b.titles, "episode")}, {seasonsText(b.seasons)}
              </InboxRow>
            )
          }
        </Section>
      )}

      <Section
        title="From your agent"
        text="What it said these are, and we know the titles. Look them over before you add them."
        items={byAgent}
        action={
          <Button
            size="3"
            loading={busy === "agent"}
            disabled={busy !== null}
            onClick={() =>
              answer("agent", () =>
                addImportRows(
                  jobId,
                  byAgent.flatMap((b) => b.ids)
                )
              )
            }
          >
            Add {agentTitles === 1 ? "it" : `all ${number(agentTitles)}`}
          </Button>
        }
      >
        {(b) => {
          const [film] = b.films ?? [];
          return film ? (
            <InboxRow
              {...row(b)}
              name={film.year ? `${film.name}, ${film.year}` : film.name}
              posterUrl={film.posterUrl}
              actions={
                <>
                  {button(b, "Another title", () => setPicking({ bundle: b }))}
                  {button(b, "Leave out", () => leaveOut(b))}
                </>
              }
            >
              “{b.title}”
            </InboxRow>
          ) : (
            <InboxRow
              {...row(b)}
              name={b.series?.name ?? sentName(b)}
              posterUrl={b.series?.posterUrl ?? null}
              actions={
                <>
                  {button(b, "Go through", () => open(b, b.series!.id))}
                  {button(b, "Leave out", () => leaveOut(b))}
                </>
              }
            >
              {count(b.titles, "episode")}, {seasonsText(b.seasons)}
              {b.series?.name !== sentName(b) &&
                `. “${sentName(b)}” in the file`}
            </InboxRow>
          );
        }}
      </Section>

      {!matching && openLines > 0 && (
        <Flex direction="column" gap="3" align="start">
          <Text as="p" size="2" color="gray">
            {count(openLines, "line")} below{" "}
            {openLines === 1 ? "needs" : "need"} an answer from you. Your own AI
            agent can help with {openLines === 1 ? "it" : "them"}.
          </Text>
          <AgentHelp
            jobId={jobId}
            source={inbox.source}
            disabled={busy !== null}
            onSent={(next) => {
              if (next) setInbox(next);
            }}
          />
        </Flex>
      )}

      <Section
        title="Is this right?"
        text="Our best guess. Nothing here is added unless you say so."
        items={by("check")}
      >
        {(b) =>
          b.films ? (
            <InboxRow
              {...row(b)}
              name={b.title}
              actions={
                <>
                  {button(b, "Another title", () => setPicking({ bundle: b }))}
                  {button(b, "Leave out", () => leaveOut(b))}
                </>
              }
            >
              {datesText(b.first, b.last)}
              <div className="film-choices">
                {b.films.map((film) => (
                  <button
                    key={film.id}
                    type="button"
                    className="film-choice"
                    disabled={busy !== null}
                    onClick={() =>
                      answer(b.id, () => pickFilm(jobId, b.ids, film.id))
                    }
                  >
                    <Poster url={film.posterUrl} alt="" width={56} />
                    <div>
                      <Text as="p" size="2" color="gray" highContrast>
                        {film.name}
                      </Text>
                      <Text as="p" size="1" color="gray">
                        {film.year ?? "Year unknown"}
                      </Text>
                      <Text as="p" size="1" color="amber" mt="1">
                        Add this one
                      </Text>
                    </div>
                  </button>
                ))}
              </div>
            </InboxRow>
          ) : (
            <InboxRow
              {...row(b)}
              name={b.series?.name ?? sentName(b)}
              posterUrl={b.series?.posterUrl ?? null}
              actions={
                <>
                  {button(b, "Add", () => add(b), true)}
                  {button(b, "Go through", () => open(b, b.series!.id))}
                  {button(b, "Leave out", () => leaveOut(b))}
                </>
              }
            >
              {count(b.titles, "episode")}, {seasonsText(b.seasons)}.{" "}
              {whyText(b.whys)}
              {b.unplaced > 0 &&
                ` For ${count(b.unplaced, "more line")} we don’t know the episode.`}
            </InboxRow>
          )
        }
      </Section>

      <Section
        title="Which show was this?"
        text="These lines came without a name. If you remember what you watched then, we can check whether its seasons fit."
        items={by("nameless")}
      >
        {(b) => (
          <InboxRow
            {...row(b)}
            name={datesText(b.first, b.last) || "Date unknown"}
            actions={
              <>
                {button(
                  b,
                  "Pick a show",
                  () => setPicking({ bundle: b }),
                  true
                )}
                {button(b, "Leave out", () => leaveOut(b))}
              </>
            }
          >
            {count(b.lines, "line")}
            {b.run &&
              b.run.length > 0 &&
              `, in ${b.run.length === 1 ? "a season" : "seasons"} of ${list(b.run.map(String))} episodes`}
          </InboxRow>
        )}
      </Section>

      <Section
        title="Not found"
        text="We don’t know these by the names in the file. You can look them up, or leave them."
        items={by("not-found")}
      >
        {(b) => (
          <InboxRow
            {...row(b)}
            name={b.series?.name ?? sentName(b)}
            actions={
              <>
                {b.series
                  ? button(
                      b,
                      "Pick episodes",
                      () => open(b, b.series!.id),
                      true
                    )
                  : button(b, "Look up", () => setPicking({ bundle: b }), true)}
                {button(b, "Leave out", () => leaveOut(b))}
              </>
            }
          >
            {[
              b.lines > 1 && count(b.lines, "line"),
              datesText(b.first, b.last),
              b.series &&
                `we know the show, but not ${b.lines === 1 ? "this episode" : "these episodes"}`,
            ]
              .filter(Boolean)
              .join(", ")}
          </InboxRow>
        )}
      </Section>

      {!matching && sure.length === 0 && inbox.follow.length > 0 && (
        <FollowChoice
          key={inbox.follow.length}
          inbox={inbox}
          busy={busy !== null}
          loading={busy === "follow"}
          onChoose={(ids) =>
            answer("follow", () => followFromImport(jobId, ids))
          }
        />
      )}

      {!matching && bundles.length > 0 && (
        <Flex direction="column" gap="3" align="start">
          <LeaveRest
            lines={tally.waiting ?? 0}
            disabled={busy !== null}
            onConfirm={() => answer("rest", () => dropImportRows(jobId, null))}
          />
          <Text as="p" size="2" color="gray">
            There is no hurry. What still waits on{" "}
            {formatDay(deletedOn, timeZone)} is deleted.
          </Text>
        </Flex>
      )}

      {!matching && bundles.length === 0 && (
        <Flex direction="column" gap="3" align="start">
          <Text as="p" size="3">
            {inbox.counts.rows === 0
              ? "Everything in this file had been imported before."
              : "That’s all of it."}
          </Text>
          <Button asChild variant="soft">
            <Link href="/app/library">Go to your library</Link>
          </Button>
        </Flex>
      )}

      {picking?.choice && (
        <EpisodePicker
          key={`${picking.bundle.id}-${picking.choice.show.id}`}
          choice={picking.choice}
          busy={busy !== null}
          failed={picking.message}
          onAdd={async (picks) => {
            const { bundle, choice } = picking;
            const { id } = choice!.show;
            if (
              await answer(bundle.id, () =>
                answerShow(jobId, bundle.id, id, picks)
              )
            )
              setPicking(null);
            else setPicking({ ...picking, message: FAILED });
          }}
          onOther={() => setPicking({ bundle: picking.bundle })}
          onClose={() => setPicking(null)}
        />
      )}
      {picking && !picking.choice && (
        <TitlePicker
          key={picking.bundle.id}
          title={
            picking.bundle.match === "nameless"
              ? "Which show was this?"
              : "What is it called here?"
          }
          description={
            picking.bundle.match === "nameless"
              ? `${count(picking.bundle.lines, "line")}, ${datesText(picking.bundle.first, picking.bundle.last)}`
              : `“${sentName(picking.bundle)}” in the file`
          }
          suggestion={
            picking.bundle.match === "nameless"
              ? ""
              : searchName(picking.bundle)
          }
          kind={
            picking.bundle.match === "nameless" || picking.bundle.series
              ? "series"
              : undefined
          }
          busy={busy !== null}
          onPick={pick}
          onClose={() => setPicking(null)}
        >
          {picking.message && (
            <Text as="p" size="2" color="red" mt="3" role="alert">
              {picking.message}
            </Text>
          )}
          {picking.fit && (
            <Flex
              className="picker-fit"
              align="center"
              justify="between"
              gap="3"
              mt="3"
            >
              <Text size="2" role="status">
                {picking.fit.fits === picking.fit.of
                  ? `All ${number(picking.fit.of)} fit ${picking.fit.hit.name}`
                  : `${number(picking.fit.fits)} of ${number(picking.fit.of)} fit ${picking.fit.hit.name}`}
                , {seasonsText(picking.fit.seasons)}.
              </Text>
              <Button
                loading={busy === picking.bundle.id}
                onClick={async () => {
                  const { bundle, fit } = picking;
                  if (
                    await answer(bundle.id, () =>
                      addRun(jobId, bundle.id, fit!.hit.id)
                    )
                  )
                    setPicking(null);
                }}
              >
                Add {picking.fit.fits === 1 ? "it" : "them"}
              </Button>
            </Flex>
          )}
        </TitlePicker>
      )}

      <div role="status" className="inbox-note" data-shown={note !== null}>
        {note}
      </div>
    </Flex>
  );
}

/** One kind of question. Long lists open on demand, and answers fold away. */
function Section({
  title,
  text,
  items,
  action,
  children,
}: {
  title: string;
  text: string;
  items: InboxBundle[];
  action?: React.ReactNode;
  children: (bundle: InboxBundle) => React.ReactNode;
}) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, FIRST);

  return (
    <section>
      <Flex justify="between" align="start" gap="4" wrap="wrap" mb="3">
        <Box flexGrow="1" flexBasis="280px">
          <Heading as="h2" size="4">
            {title}
          </Heading>
          <Text as="p" size="2" color="gray" mt="1">
            {text}
          </Text>
        </Box>
        {action}
      </Flex>
      <MotionConfig reducedMotion="user">
        <AnimatePresence initial={false}>
          {shown.map((bundle) => (
            <motion.div
              key={bundle.id}
              style={{ overflow: "hidden" }}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              {children(bundle)}
            </motion.div>
          ))}
        </AnimatePresence>
      </MotionConfig>
      {items.length > shown.length && (
        <Box mt="3">
          <Button variant="soft" color="gray" onClick={() => setAll(true)}>
            Show all {number(items.length)}
          </Button>
        </Box>
      )}
    </section>
  );
}

/** The last question: which of the shows still running to follow. */
function FollowChoice({
  inbox,
  busy,
  loading,
  onChoose,
}: {
  inbox: Inbox;
  busy: boolean;
  loading: boolean;
  onChoose: (ids: number[]) => void;
}) {
  // Watched in the year before the import: still with it, most likely.
  const recent = new Date(Date.parse(inbox.createdAt) - 365 * DAY_MS)
    .toISOString()
    .slice(0, 10);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(
    () =>
      new Set(
        inbox.follow.filter((s) => (s.last ?? "") >= recent).map((s) => s.id)
      )
  );
  const toggle = (id: number) =>
    setChosen((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section>
      <Heading as="h2" size="4">
        Follow any of these?
      </Heading>
      <Text as="p" size="2" color="gray" mt="1" mb="3">
        They are still running. New episodes of the shows you follow show up in
        your feed. The ones you watched in the last year are ticked.
      </Text>
      <Box className="follow-choices">
        {inbox.follow.map((show) => (
          <Text as="label" size="2" key={show.id} className="follow-choice">
            <Checkbox
              checked={chosen.has(show.id)}
              onCheckedChange={() => toggle(show.id)}
            />
            <Poster url={show.posterUrl} alt="" width={32} />
            {show.name}
          </Text>
        ))}
      </Box>
      <Flex gap="3" mt="4">
        <Button
          loading={loading}
          disabled={busy || chosen.size === 0}
          onClick={() => onChoose([...chosen])}
        >
          Follow {chosen.size === 0 ? "shows" : count(chosen.size, "show")}
        </Button>
        <Button
          variant="soft"
          color="gray"
          disabled={busy}
          onClick={() => onChoose([])}
        >
          None of them
        </Button>
      </Flex>
    </section>
  );
}

function LeaveRest({
  lines,
  disabled,
  onConfirm,
}: {
  lines: number;
  disabled: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger>
        <Button variant="soft" color="gray" disabled={disabled}>
          Leave out the rest
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Content maxWidth="420px">
        <AlertDialog.Title>Leave out the rest?</AlertDialog.Title>
        <AlertDialog.Description size="2">
          {count(lines, "line")} will not be added, and we won’t ask about{" "}
          {lines === 1 ? "it" : "them"} again, also if you import the same file
          later.
        </AlertDialog.Description>
        <Flex gap="3" mt="4" justify="end">
          <AlertDialog.Cancel>
            <Button variant="soft" color="gray">
              Go back
            </Button>
          </AlertDialog.Cancel>
          <AlertDialog.Action>
            <Button onClick={onConfirm}>Leave them out</Button>
          </AlertDialog.Action>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}
