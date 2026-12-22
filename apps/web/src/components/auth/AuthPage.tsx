import Link from "next/link";
import { Box, Container, Flex, Heading, Text } from "@radix-ui/themes";
import { ForgetSearches } from "@/components/search/RecentSearches";
import { StubsMark } from "@/components/StubsMark";

/** The frame around every page on the way in: sign in, sign up, the password
 *  and email-link pages. */
export function AuthPage({
  title,
  lead,
  children,
}: {
  title: string;
  /** Under the title: what this is, and the way to the other door. */
  lead?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Container size="1" px="4">
      <ForgetSearches />
      <Flex
        direction="column"
        gap="5"
        pt={{ initial: "7", sm: "9" }}
        pb="9"
        maxWidth="380px"
        mx="auto"
      >
        <Link
          href="/"
          aria-label="stubs.tv home"
          style={{
            alignSelf: "flex-start",
            color: "inherit",
            textDecoration: "none",
          }}
        >
          <Flex align="center" gap="3">
            <Box
              width="64px"
              style={{ transform: "rotate(-6deg)", display: "flex" }}
            >
              <StubsMark width="100%" />
            </Box>
            <Text size="6" weight="bold">
              stubs.tv
            </Text>
          </Flex>
        </Link>
        <Flex direction="column" gap="2" mt="3">
          <Heading as="h1" size="7">
            {title}
          </Heading>
          {lead}
        </Flex>
        {children}
      </Flex>
    </Container>
  );
}
