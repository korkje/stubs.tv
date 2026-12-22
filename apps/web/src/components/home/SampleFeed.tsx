"use client";

import { useState } from "react";
import { Box, Card, Flex, Text } from "@radix-ui/themes";
import { ScrambleReveal } from "@/components/ScrambleReveal";
import { SeenToggle } from "@/components/up-next/UpNextRow";

// Made-up shows. Real ones would mean borrowing their artwork to sell this.
const EPISODES = [
  {
    show: "Harbour Line",
    code: "2×06",
    name: "Low Water",
    overview:
      "The last ferry leaves without its captain, and Ingrid finds out who has been signing the logbook.",
    art: <circle cx="28" cy="34" r="12" fill="var(--amber-9)" />,
    sky: "var(--blue-8)",
    ground: "var(--blue-11)",
  },
  {
    show: "The Night Desk",
    code: "1×03",
    name: "Correction",
    overview:
      "A one-line correction on page nine turns out to be the only true thing in the paper.",
    art: (
      <rect x="17" y="18" width="22" height="40" rx="2" fill="var(--amber-9)" />
    ),
    sky: "var(--plum-8)",
    ground: "var(--plum-11)",
  },
];

/**
 * The feed in miniature on the front page, with the app's own eye and
 * scrambled synopses, so what they do is there to try. Nothing is saved.
 */
export function SampleFeed() {
  return (
    <Flex direction="column" gap="2">
      {EPISODES.map((episode) => (
        <SampleRow key={episode.show} episode={episode} />
      ))}
    </Flex>
  );
}

function SampleRow({ episode }: { episode: (typeof EPISODES)[number] }) {
  const [seen, setSeen] = useState(false);
  return (
    <Card>
      <Flex gap="4" align="start">
        <Box asChild flexShrink="0" style={{ borderRadius: "var(--radius-3)" }}>
          <svg width="56" height="84" viewBox="0 0 56 84" aria-hidden>
            <rect width="56" height="84" fill={episode.sky} />
            {episode.art}
            <path
              d="M0 58 L20 48 L38 58 L56 50 V84 H0 Z"
              fill={episode.ground}
            />
          </svg>
        </Box>
        <Flex direction="column" gap="1" flexGrow="1" minWidth="0">
          <Flex justify="between" align="start" gap="2">
            <Text weight="bold" size="3">
              {episode.show}
            </Text>
            <Flex align="center" flexShrink="0" height="var(--line-height-3)">
              <SeenToggle
                label={`${episode.show} ${episode.code}`}
                seen={seen}
                onChange={setSeen}
                save={async () => {}}
              />
            </Flex>
          </Flex>
          <Flex align="center" gap="2">
            <Text
              size="1"
              color="gray"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {episode.code}
            </Text>
            <Text size="2">{episode.name}</Text>
          </Flex>
          <ScrambleReveal text={episode.overview} revealed={seen} />
        </Flex>
      </Flex>
    </Card>
  );
}
