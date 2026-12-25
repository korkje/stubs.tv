"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import {
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Checkbox,
  Flex,
  Heading,
  RadioGroup,
  Text,
  TextField,
} from "@radix-ui/themes";
import { ExclamationTriangleIcon } from "@radix-ui/react-icons";
import { groupRows } from "@stubs/title-match";
import { CopyButton } from "@/components/CopyButton";
import { formatDate } from "@/lib/format";
import { guidePrompt } from "@/lib/import/guide";
import {
  decodeFile,
  HistoryFileError,
  readHistoryFile,
  type HistoryFile,
  type SkipReason,
} from "@/lib/import/history-file";
import { startInboxImport } from "@/lib/import/inbox-actions";
import { count, list, number } from "@/lib/import/inbox-text";
import { EmailWhenDone } from "./EmailWhenDone";
import { FileField } from "./FileField";

const SKIPPED: Record<SkipReason, string> = {
  title: "no title",
  cells: "not as many columns as the first line",
  date: "a date we can’t read, or that hasn’t been yet",
  number: "a season, episode or year that isn’t a number",
  long: "a title that is too long",
};
/** Line numbers named per reason. */
const LINES = 5;

/**
 * Netflix's file or a list in our format: read and shown in the browser, free
 * and without an account, and sent to be matched when the user says so.
 */
export function HistoryImporter({
  mode,
  canEmail = false,
}: {
  mode: "public" | "app";
  /** Whether this instance can send email. */
  canEmail?: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState<string | null>(null);
  const [file, setFile] = useState<HistoryFile | null>(null);
  const [dayFirst, setDayFirst] = useState<boolean | null>(null);
  const [source, setSource] = useState("");
  const [addSure, setAddSure] = useState(false);
  const [emailMe, setEmailMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  // A self-hosted instance has its own address.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "https://stubs.tv"
  );
  const prompt = guidePrompt(origin);

  const read = (content: string, order: boolean | null) => {
    setError(null);
    try {
      setFile(readHistoryFile(content, order));
    } catch (err) {
      setFile(null);
      setError(
        err instanceof HistoryFileError
          ? err.message
          : "Could not read that file."
      );
    }
  };

  const choose = async (chosen: File | null) => {
    setText(null);
    setFile(null);
    setDayFirst(null);
    setError(null);
    if (!chosen) return;
    try {
      const content = decodeFile(new Uint8Array(await chosen.arrayBuffer()));
      setText(content);
      read(content, null);
    } catch (err) {
      setError(
        err instanceof HistoryFileError
          ? err.message
          : "Could not read that file."
      );
    }
  };

  const isNetflix = file?.format === "netflix";
  const isAsking = file !== null && file.question !== null && dayFirst === null;

  const send = () => {
    if (!file || isAsking) return;
    const from = isNetflix ? "Netflix" : source.trim();
    if (!from) return setError("Say where this history is from.");
    setError(null);
    startSending(async () => {
      try {
        const started = await startInboxImport({
          source: from,
          rows: file.rows,
          addSure,
          emailMe,
        });
        if ("refused" in started) return setError(started.refused);
        router.push(`/app/import/${started.jobId}`);
      } catch (err) {
        // An account that can't write is sent to the plans.
        unstable_rethrow(err);
        setError("The import could not start. Try again.");
      }
    });
  };

  const Frame = mode === "public" ? Card : Box;
  const inset = mode === "public" ? "2" : "0";

  return (
    <Flex direction="column" gap="5">
      <Frame>
        <Flex direction="column" gap="4" p={inset}>
          <Box>
            <FileField
              label="Your history (.csv)"
              accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values"
              onChoose={choose}
            />
            <Text as="p" size="1" color="gray" mt="1">
              Read in your browser. Titles, numbers and dates are sent if you
              import, and nothing else.
            </Text>
          </Box>
          {/* Of no more use once there is a file. */}
          {!file && (
            <Box>
              <details className="import-help">
                <summary>Get it from Netflix</summary>
                <ol>
                  <li>
                    In a web browser, sign in to Netflix and open your{" "}
                    <a
                      href="https://www.netflix.com/account"
                      target="_blank"
                      rel="noreferrer"
                    >
                      account
                    </a>
                    .
                  </li>
                  <li>
                    Under Profiles, choose the one whose history you want, then
                    Watch history.
                  </li>
                  <li>
                    Choose Download All at the bottom of the page. For more
                    profiles, do the same for each.
                  </li>
                </ol>
              </details>
              <details className="import-help">
                <summary>Make a list yourself</summary>
                <p>
                  For any other service, use a spreadsheet saved as CSV. The
                  first line names the columns, in any order. Only the title is
                  needed, but the more a line says, the surer we are of what it
                  was.
                </p>
                <dl>
                  <dt>title</dt>
                  <dd>The movie or show</dd>
                  <dt>type</dt>
                  <dd>movie or episode</dd>
                  <dt>season, episode</dt>
                  <dd>Numbers</dd>
                  <dt>episode_title</dt>
                  <dd>The name of the episode</dd>
                  <dt>year</dt>
                  <dd>When it came out, to tell movies with one name apart</dd>
                  <dt>watched_on</dt>
                  <dd>The day, as 2026-01-31. Leave it empty if unknown</dd>
                </dl>
                <p>
                  <a href="/example-history.csv" download>
                    Download an example
                  </a>
                </p>
              </details>
              <details className="import-help">
                <summary>Have your AI agent make it</summary>
                <p>
                  An agent that can use your browser can go through a service
                  and write the list for you. Give it this:
                </p>
                <blockquote>{prompt}</blockquote>
                <CopyButton text={prompt} />
                <p>
                  It should ask which profile to take, and leave signing in to
                  you. Some services don’t allow automated access. It is your
                  account, so that choice is yours. You can read{" "}
                  <a href="/import/guide.md" target="_blank">
                    what we tell the agent
                  </a>
                  .
                </p>
              </details>
            </Box>
          )}
        </Flex>
      </Frame>

      {file && (
        <Frame>
          <Flex direction="column" gap="4" p={inset}>
            <Preview file={file} />

            {mode === "app" && file.question && (
              <Box>
                <Text as="p" size="2" weight="medium" mb="2" id="date-order">
                  Which day is {file.question.written}?
                </Text>
                <RadioGroup.Root
                  size="2"
                  aria-labelledby="date-order"
                  value={dayFirst === null ? "" : dayFirst ? "day" : "month"}
                  onValueChange={(value) => {
                    setDayFirst(value === "day");
                    read(text!, value === "day");
                  }}
                >
                  <RadioGroup.Item value="day">
                    {formatDate(file.question.dayFirst)}
                  </RadioGroup.Item>
                  <RadioGroup.Item value="month">
                    {formatDate(file.question.monthFirst)}
                  </RadioGroup.Item>
                </RadioGroup.Root>
              </Box>
            )}

            {mode === "app" ? (
              <>
                {!isNetflix && (
                  <label>
                    <Text as="div" size="2" mb="1" weight="medium">
                      Where is it from?
                    </Text>
                    <TextField.Root
                      size="3"
                      maxLength={40}
                      placeholder="The service, or “My list”"
                      value={source}
                      onChange={(event) => setSource(event.currentTarget.value)}
                    />
                  </label>
                )}
                <Text as="label" size="2">
                  <Flex gap="2" align="start">
                    <Checkbox
                      checked={addSure}
                      onCheckedChange={(value) => setAddSure(value === true)}
                    />
                    <span>
                      Add what you’re sure of right away.{" "}
                      <Text color="gray">
                        Otherwise you look through everything first. Either way
                        you can undo it.
                      </Text>
                    </span>
                  </Flex>
                </Text>
                {canEmail && (
                  <EmailWhenDone checked={emailMe} onChange={setEmailMe} />
                )}
                <Box>
                  <Button
                    size="3"
                    onClick={send}
                    disabled={isAsking || (!isNetflix && !source.trim())}
                    loading={sending}
                  >
                    Look up{" "}
                    {file.rows.length === 1 ? "the title" : "the titles"}
                  </Button>
                </Box>
              </>
            ) : (
              <Flex direction="column" gap="2">
                <Text size="2">
                  To import it, create an account and choose the file again. The
                  first 30 days are free, and you don’t need a card.
                </Text>
                <Box>
                  <Button size="3" asChild>
                    <Link href="/signup?next=/app/import">
                      Create an account to import
                    </Link>
                  </Button>
                </Box>
              </Flex>
            )}
          </Flex>
        </Frame>
      )}

      {error && (
        <Callout.Root color="red" role="alert">
          <Callout.Icon>
            <ExclamationTriangleIcon />
          </Callout.Icon>
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}
    </Flex>
  );
}

function Preview({ file }: { file: HistoryFile }) {
  const names = groupRows(file.rows.map((row, id) => ({ ...row, id }))).groups;
  const dates = file.rows.flatMap((row) => row.watchedOn ?? []).sort();
  const undated = file.rows.length - dates.length;
  const skipped = new Map<SkipReason, number[]>();
  for (const { reason, line } of file.skipped)
    skipped.set(reason, [...(skipped.get(reason) ?? []), line]);

  return (
    <Flex direction="column" gap="3">
      <Heading as="h3" size="4">
        Found in your file
      </Heading>
      <Flex gap="2" wrap="wrap">
        <Badge size="2" color="amber">
          {count(file.rows.length, "line")}
        </Badge>
        {names.length > 0 && (
          <Badge size="2" color="amber">
            {count(names.length, "movie or show", "movies and shows")}
          </Badge>
        )}
        {dates.length > 0 && !file.question && (
          <Badge size="2" color="gray">
            back to {dates[0].slice(0, 4)}
          </Badge>
        )}
      </Flex>
      {file.nameless > 0 && (
        <Text as="p" size="2" color="gray">
          {count(file.nameless, "line says", "lines say")} which episode it was,
          but not of which show. We’ll ask you about{" "}
          {file.nameless === 1 ? "it" : "them"}.
        </Text>
      )}
      {undated > 0 && (
        <Text as="p" size="2" color="gray">
          {undated === file.rows.length
            ? "There are no dates, so these count as seen on an unknown day."
            : `${count(undated, "line has", "lines have")} no date, and ${undated === 1 ? "counts" : "count"} as seen on an unknown day.`}
        </Text>
      )}
      {[...skipped].map(([reason, lines]) => (
        <Text key={reason} as="p" size="2" color="gray">
          Left out {count(lines.length, "line")} with {SKIPPED[reason]}:{" "}
          {lines.length > LINES
            ? `${lines.slice(0, LINES).join(", ")} and ${number(lines.length - LINES)} more`
            : list(lines.map(String))}
          .
        </Text>
      ))}
      {file.ignored.length > 0 && (
        <Text as="p" size="2" color="gray">
          Not used: {list(file.ignored)}.
        </Text>
      )}
    </Flex>
  );
}
