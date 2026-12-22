import { Flex, Heading, Text } from "@radix-ui/themes";

/** Shared with the loading state, so the page arrives under a heading that
 *  is already there. */
export function StatsHeader({ empty = false }: { empty?: boolean }) {
  return (
    <Flex direction="column" gap="1">
      <Heading as="h1" size="6">
        Genres and decades
      </Heading>
      <Text size="2" color="gray">
        Hours watched, by when it came out. A title counts in each of its
        genres.
        {!empty &&
          " Pick a square, a genre or a decade to see what is behind it."}
      </Text>
    </Flex>
  );
}
