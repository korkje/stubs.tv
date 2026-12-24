"use client";

import { useState } from "react";
import {
  Button,
  Dialog,
  Flex,
  Heading,
  Text,
  TextArea,
} from "@radix-ui/themes";
import { CopyButton } from "@/components/CopyButton";
import { agentTask, readAnswers } from "@/lib/import/agent";
import { getOpenLines, sendAnswers } from "@/lib/import/inbox-actions";
import { count } from "@/lib/import/inbox-text";
import type { Inbox, OpenLine } from "@/lib/import/types";

/**
 * Hands the open lines to the user's own AI agent, and takes its answer. The
 * user carries both, so it works with any agent.
 */
export function AgentHelp({
  jobId,
  source,
  disabled,
  onSent,
}: {
  jobId: number;
  source: string;
  disabled: boolean;
  onSent: (inbox: Inbox | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<OpenLine[] | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Fetched when it opens and not when it is copied: Safari only lets a page
  // copy in the very moment of the tap.
  const load = async () => {
    setLines(null);
    setError(null);
    try {
      setLines(await getOpenLines(jobId));
    } catch {
      setError("Could not load the lines. Close this and try again.");
    }
  };

  const task = lines && agentTask(source, lines);
  const read =
    lines && text.trim()
      ? readAnswers(text, new Set(lines.map(({ line }) => line)))
      : null;
  const found = read?.answers.length ?? 0;

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      const result = await sendAnswers(jobId, read!.answers);
      if ("refused" in result) return setError(result.refused);
      setOpen(false);
      setText("");
      onSent(result.inbox);
    } catch {
      setError("That didn’t work. Try again.");
    } finally {
      setSending(false);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([task!], { type: "text/markdown" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "stubs-tv-open-lines.md";
    link.click();
    // Safari reads it after the click has returned.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <Dialog.Trigger>
        <Button variant="soft" disabled={disabled}>
          Ask your AI agent
        </Button>
      </Dialog.Trigger>
      <Dialog.Content maxWidth="520px" size="3">
        <Dialog.Title mb="1">Ask your AI agent</Dialog.Title>
        <Dialog.Description size="2" color="gray" mb="4">
          An agent like Claude or ChatGPT is often good at titles in other
          languages. We look up what it answers, and nothing is added before you
          say so.
        </Dialog.Description>

        <Heading as="h3" size="3" mb="1">
          1. Give it the open lines
        </Heading>
        <Text as="p" size="2" color="gray" mb="3">
          {lines
            ? `${count(lines.length, "line")}, with what to do. Titles and dates from your file, and nothing else about you.`
            : "Getting the lines…"}
        </Text>
        <Flex gap="3" mb="5">
          {task ? (
            <>
              <CopyButton text={task} />
              <Button variant="soft" color="gray" onClick={download}>
                Download as a file
              </Button>
            </>
          ) : (
            <Button variant="soft" disabled>
              Copy
            </Button>
          )}
        </Flex>

        <Heading as="h3" size="3" mb="1">
          2. Paste its answer
        </Heading>
        <Text as="p" size="2" color="gray" mb="3">
          All of it is fine. We find the list.
        </Text>
        <TextArea
          size="3"
          rows={6}
          aria-label="The agent’s answer"
          disabled={!lines || sending}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
        />
        <Text as="p" size="2" color="gray" mt="2" role="status">
          {text.trim() &&
            lines &&
            (read
              ? `${count(found, "answer")}.${
                  read.unusable > 0
                    ? ` ${count(read.unusable, "line")} of it can’t be used.`
                    : ""
                }`
              : "There is no list in this. It should start with “line,title”.")}
        </Text>
        {error && (
          <Text as="p" size="2" color="red" mt="2" role="alert">
            {error}
          </Text>
        )}
        <Flex justify="end" gap="3" mt="4">
          <Dialog.Close>
            <Button variant="soft" color="gray">
              Cancel
            </Button>
          </Dialog.Close>
          <Button disabled={found === 0} loading={sending} onClick={send}>
            Look {found === 1 ? "it" : "them"} up
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
