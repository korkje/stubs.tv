import Link from "next/link";
import {
  Box,
  Button,
  Container,
  Flex,
  Grid,
  Heading,
  Link as RadixLink,
  Section,
  Separator,
  Text,
} from "@radix-ui/themes";
import { SampleFeed } from "@/components/home/SampleFeed";
import {
  sampleEpisodeMinutes,
  sampleEras,
  sampleMovieMinutes,
  sampleTimeline,
} from "@/components/home/sample";
import { Ticket } from "@/components/library/Ticket";
import { EraHeatmap } from "@/components/stats/EraHeatmap";
import { PricingSection } from "@/components/PricingSection";
import { StubsMark } from "@/components/StubsMark";
import { isSelfHosted } from "@/lib/self-hosted";

// billing-tagged questions only make sense where billing exists; a
// self-hosted instance drops them (ADR-0019) and keeps the product ones.
const faq = [
  {
    q: "Is there a free trial?",
    a: "Yes. A new account has everything for 30 days, and you don't add a card. When the trial ends nothing is charged: your account becomes read-only until you pick a plan.",
    billing: true,
  },
  {
    q: "Can I bring my TV Time history?",
    a: "Yes — and better than anywhere else. TV Time's export is keyed by TheTVDB ids, the catalogue stubs.tv runs on, so shows and episodes import exactly rather than being fuzzy-matched. The preview is free and runs in your browser.",
  },
  {
    q: "What about Netflix and the others?",
    a: "Netflix lets you download your history, and the file goes in as it is. For other services you can make a list in a spreadsheet. Those only have titles, so we match them, show you what we found, and ask where we aren't sure.",
  },
  {
    q: "How do I cancel?",
    a: "Through the customer portal — every receipt email links to it. Your plan runs to the end of what you paid for.",
    billing: true,
  },
  {
    q: "What happens to my history if I stop paying, or never start?",
    a: "Nothing is deleted. Your account becomes read-only: you can see everything and export everything, you just can't add to it until you pick a plan.",
    billing: true,
  },
  {
    q: "Can I run it myself?",
    a: "Yes. The code is fair source and self-hosting is free — the repository has instructions.",
  },
];

/** Words on one side, a working piece of the app on the other. */
function Showcase({
  title,
  body,
  note,
  flip,
  children,
}: {
  title: string;
  body: string;
  note?: string;
  flip?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Section size="2">
      <Grid
        columns={{ initial: "1", md: "2" }}
        gapX="8"
        gapY="5"
        align="center"
      >
        <Flex
          direction="column"
          gap="3"
          maxWidth="440px"
          className={flip ? "showcase-second" : undefined}
        >
          <Heading size="7">{title}</Heading>
          <Text size="3" color="gray">
            {body}
          </Text>
          {note && (
            <Text size="2" weight="medium">
              {note}
            </Text>
          )}
        </Flex>
        <Box minWidth="0">{children}</Box>
      </Grid>
    </Section>
  );
}

function Point({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Flex direction="column" gap="1">
      <Heading size="3">{title}</Heading>
      <Text size="3" color="gray">
        {children}
      </Text>
    </Flex>
  );
}

export default function Home() {
  const selfHosted = isSelfHosted();
  return (
    <Container size="3" px="4">
      <Flex direction="column" align="center" pt={{ initial: "8", sm: "9" }} pb="8" gap="2">
        {/* The lockup at full size overflows a phone (120px mark + size-9
            heading is wider than 375px), so both step down together. */}
        <Flex direction="row" align="center" gap={{ initial: "3", sm: "4" }}>
          <Box
            style={{ transform: "rotate(-6deg)" }}
            width={{ initial: "84px", sm: "120px" }}
            flexShrink="0"
          >
            <StubsMark width="100%" />
          </Box>
          <Heading size={{ initial: "8", sm: "9" }}>stubs.tv</Heading>
        </Flex>

        <Flex direction="column" align="center" gap="5" pt="6" maxWidth="520px">
          <Text size="4" color="gray" align="center">
            Keep track of the movies and TV shows you watch, episode by
            episode. See what you have seen, what is left, and how much time
            it added up to.
          </Text>
          <Flex gap="3" pt="2">
            <Button size="3" asChild>
              <Link href="/signup">Create account</Link>
            </Button>
            {/* Deliberately /app, not /login: the middleware sends signed-out
                visitors to the login page, and signed-in ones go straight in —
                without this page (static) having to know who's asking. */}
            <Button size="3" variant="soft" asChild>
              <Link href="/app">Sign in</Link>
            </Button>
          </Flex>
          {!selfHosted && (
            <Text size="2" color="gray" align="center">
              Free for 30 days, no card needed.
            </Text>
          )}
        </Flex>
      </Flex>

      {/* The product, not pictures of it: the app's own components with an
          invented library, so they stay true to it and can be tried. */}
      <Box maxWidth="880px" mx="auto">
        <Ticket
          episodeMinutes={sampleEpisodeMinutes}
          movieMinutes={sampleMovieMinutes}
          timeline={sampleTimeline}
        />
        <Text as="p" size="1" color="gray" align="center" mt="3">
          A made-up library. Run along the barcode to see when it all came out.
        </Text>
      </Box>

      <Showcase
        title="Always know what's next"
        body="Follow the shows you watch and the feed lines up what you have not seen, in the order it came out, with what is coming below. Synopses can stay scrambled until you mark the episode as seen."
        note="Try the eye."
      >
        <SampleFeed />
      </Showcase>

      <Showcase
        title="See what it adds up to"
        body="Hours by genre and decade, progress for every show, and the total. In the app each square opens into the titles behind it. It's a memory box, not a scoreboard: no streaks, no guilt."
        flip
      >
        <EraHeatmap cells={sampleEras} interactive={false} />
      </Showcase>

      <Section size="2">
        <Grid columns={{ initial: "1", sm: "3" }} gapX="6" gapY="5">
          <Point title="Movies and TV together">
            Tracked episode by episode. Mark one episode, a season or a whole
            show in a tap, and unmark it just as easily.
          </Point>
          <Point title="Bring your history">
            From{" "}
            <RadixLink asChild>
              <Link href="/import">Netflix or a list of your own</Link>
            </RadixLink>
            , or straight in from a{" "}
            <RadixLink asChild>
              <Link href="/import/tv-time">TV Time export</Link>
            </RadixLink>
            . See what your file holds for free.
          </Point>
          <Point title="Yours to keep">
            stubs.tv exists because a tracking service died and took a decade
            of history with it. Export everything, delete everything, or host
            it yourself.
          </Point>
        </Grid>
      </Section>

      {/* A self-hosted instance has nothing to sell (ADR-0019). */}
      {!selfHosted && (
        <Section size="2" id="pricing">
          <Flex direction="column" gap="5">
            <Flex direction="column" gap="2" align="center">
              <Heading size="7">Pricing</Heading>
              <Text size="3" color="gray" align="center">
                Every plan is full access. Prices include VAT — payment runs
                through Polar.
              </Text>
            </Flex>
            <PricingSection />
          </Flex>
        </Section>
      )}

      <Section size="2">
        <Flex direction="column" gap="5" maxWidth="640px" mx="auto">
          <Heading size="7" align="center">
            Questions
          </Heading>
          {faq
            .filter((item) => !selfHosted || !item.billing)
            .map((item) => (
            <Flex key={item.q} direction="column" gap="1">
              <Heading size="3">{item.q}</Heading>
              <Text size="3" color="gray">
                {item.a}
              </Text>
            </Flex>
          ))}
        </Flex>
      </Section>

      <Separator size="4" />

      <Flex
        asChild
        direction={{ initial: "column", sm: "row" }}
        align="center"
        justify="between"
        gap="3"
        py="6"
      >
        <footer>
          <Text size="2" color="gray">
            A work in progress by{" "}
            <RadixLink href="https://github.com/korkje" target="_blank" rel="noreferrer">
              korkje
            </RadixLink>{" "}
            and{" "}
            <RadixLink href="https://claude.com/claude-code" target="_blank" rel="noreferrer">
              Claude
            </RadixLink>
            .
          </Text>
          <Flex gap="4">
            <RadixLink asChild size="2" color="gray">
              <Link href="/import">Import</Link>
            </RadixLink>
            <RadixLink asChild size="2" color="gray">
              <Link href="/import/tv-time">TV Time import</Link>
            </RadixLink>
            <RadixLink asChild size="2" color="gray">
              <Link href="/privacy">Privacy</Link>
            </RadixLink>
            <RadixLink asChild size="2" color="gray">
              <Link href="/terms">Terms</Link>
            </RadixLink>
            <RadixLink
              size="2"
              color="gray"
              href="https://github.com/korkje/stubs.tv"
              target="_blank"
              rel="noreferrer"
            >
              Source
            </RadixLink>
          </Flex>
        </footer>
      </Flex>
    </Container>
  );
}
