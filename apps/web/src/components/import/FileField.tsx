"use client";

import { useState } from "react";
import { Flex, Text } from "@radix-ui/themes";

/**
 * A file picker drawn by us. The browser's own can only be styled in part:
 * iPhones put a file icon in it, which came out as a yellow box.
 */
export function FileField({
  label,
  accept,
  onChoose,
}: {
  label: string;
  accept: string;
  onChoose: (file: File | null) => void;
}) {
  const [name, setName] = useState<string | null>(null);
  const choose = (file: File | null) => {
    setName(file?.name ?? null);
    onChoose(file);
  };

  return (
    <label
      className="file-field"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = event.dataTransfer.files[0];
        if (file) choose(file);
      }}
    >
      <Text as="div" size="2" mb="1" weight="medium">
        {label}
      </Text>
      <input
        type="file"
        accept={accept}
        onChange={(event) => choose(event.currentTarget.files?.[0] ?? null)}
      />
      <Flex align="center" gap="3">
        <span className="file-field-button" aria-hidden>
          Choose file
        </span>
        <Text size="2" color="gray" truncate>
          {name ?? "No file chosen"}
        </Text>
      </Flex>
    </label>
  );
}
