"use client";

import { Flex, TextField } from "@radix-ui/themes";
import { CopyButton } from "@/components/CopyButton";

/**
 * A read-only URL with a copy button — for the calendar feed URL, where
 * "select it all inside a tiny input" is exactly the fiddle a button avoids.
 * Falls back to selecting the text when the Clipboard API is unavailable
 * (non-secure contexts), so the user can copy manually.
 */
export function CopyUrlField({ url }: { url: string }) {
  return (
    <Flex gap="2" width="100%">
      <TextField.Root
        value={url}
        readOnly
        size="2"
        style={{ flexGrow: 1, minWidth: 0 }}
        onFocus={(event) => event.currentTarget.select()}
      />
      <CopyButton text={url} />
    </Flex>
  );
}
