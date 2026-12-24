"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog, Button, Flex, Text } from "@radix-ui/themes";
import { undoImport } from "@/lib/import/inbox-actions";
import { count } from "@/lib/import/inbox-text";

/** Takes back what an import added, or throws it away if that is nothing. */
export function UndoImport({ jobId, added }: { jobId: number; added: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const word = added > 0 ? "Undo import" : "Discard import";

  const undo = () =>
    start(async () => {
      try {
        setFailed(false);
        if (!(await undoImport(jobId))) return setFailed(true);
        router.push("/app/import");
        router.refresh();
      } catch {
        setFailed(true);
      }
    });

  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger>
        <Button variant="soft" color="gray" style={{ flexShrink: 0 }}>
          {word}
        </Button>
      </AlertDialog.Trigger>
      <AlertDialog.Content maxWidth="420px">
        <AlertDialog.Title>{word}?</AlertDialog.Title>
        <AlertDialog.Description size="2">
          {added > 0
            ? `This removes the ${count(added, "title")} it added to your library, and the shows you followed from it. What you marked yourself stays.`
            : "Nothing from it has been added to your library. You can import the same file again later."}
        </AlertDialog.Description>
        {failed && (
          <Text as="p" size="2" color="red" mt="3" role="alert">
            That didn’t work. Try again.
          </Text>
        )}
        <Flex gap="3" mt="4" justify="end">
          <AlertDialog.Cancel>
            <Button variant="soft" color="gray">
              Keep it
            </Button>
          </AlertDialog.Cancel>
          <Button color="red" loading={pending} onClick={undo}>
            {word}
          </Button>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}
