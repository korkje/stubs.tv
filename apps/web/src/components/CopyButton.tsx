"use client";

import { useState } from "react";
import { Button } from "@radix-ui/themes";

/**
 * Copies a text that is also on the page: where the clipboard is blocked, it
 * can still be selected.
 */
export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="soft"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Blocked, as it is outside secure contexts.
        }
      }}
    >
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}
