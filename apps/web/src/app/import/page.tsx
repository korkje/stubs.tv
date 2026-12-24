import type { Metadata } from "next";
import Link from "next/link";
import {
  Container,
  Flex,
  Heading,
  Link as RadixLink,
  Text,
} from "@radix-ui/themes";
import { WordmarkLink } from "@/components/WordmarkLink";
import { HistoryImporter } from "@/components/import/HistoryImporter";

export const metadata: Metadata = {
  title: "Import your watch history — stubs.tv",
  description:
    "Bring what you have watched on Netflix, or a list from anywhere else, to stubs.tv. See what your file holds first, free and in your browser.",
};

/** What a stranger can do with their file: see what is in it (ADR-0015). */
export default function ImportHistoryPage() {
  return (
    <Container size="2" px="4">
      <Flex direction="column" gap="5" py="9">
        <WordmarkLink />

        <Heading size="7">Bring what you have watched</Heading>
        <Text size="3" color="gray">
          Netflix lets you download your history, and a list you make yourself
          works for everything else. We match each line to its movie or episode,
          and show you what we found before anything is added. What we
          aren&apos;t sure of, we ask about.
        </Text>
        <Text size="3" color="gray">
          Choose the file to see what it holds. That happens in your browser,
          free and without an account.
        </Text>

        <HistoryImporter mode="public" />

        <Text size="2" color="gray">
          Do you have a TV Time export?{" "}
          <RadixLink asChild>
            <Link href="/import/tv-time">It has its own import</Link>
          </RadixLink>
          . Or read{" "}
          <RadixLink asChild>
            <Link href="/">more about stubs.tv</Link>
          </RadixLink>
          .
        </Text>
      </Flex>
    </Container>
  );
}
