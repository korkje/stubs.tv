import type { Metadata } from "next";
import { Container, Flex, Heading, Table, Text } from "@radix-ui/themes";
import { WordmarkLink } from "@/components/WordmarkLink";

export const metadata: Metadata = {
  title: "Privacy — stubs.tv",
  description: "What stubs.tv stores, where it lives, and your rights.",
};

/**
 * Plain-language privacy policy, kept in lockstep with docs/PRIVACY.md —
 * change that doc and this page together.
 */
export default function PrivacyPage() {
  return (
    <Container size="2" px="4">
      <Flex direction="column" gap="5" py="9">
        <WordmarkLink />
        <Heading size="7">Privacy</Heading>
        <Text size="3" color="gray">
          stubs.tv stores as little about you as it can get away with, keeps
          it in the EU, and never sells or shares it. Your watch history is
          your data.
        </Text>

        <Heading size="4">What we store</Heading>
        <Text size="3" color="gray">
          Your email address (to sign you in), a display name if you set one,
          your plan and when your trial ends, and the history you build in the app: follows, watches,
          ratings, and your settings. If you import a file, we keep its titles
          and dates until 30 days after you are done with it, or 90 days if you
          never answer what we ask about it. That is the whole list. There are no
          analytics scripts, no trackers, and no advertising on stubs.tv.
        </Text>

        <Heading size="4">Where it lives</Heading>
        <Table.Root size="1">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeaderCell>Processor</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Purpose</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell>Data</Table.ColumnHeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            <Table.Row>
              <Table.Cell>Supabase (EU, Frankfurt)</Table.Cell>
              <Table.Cell>Database and sign-in</Table.Cell>
              <Table.Cell>Email, account data, watch history</Table.Cell>
            </Table.Row>
            <Table.Row>
              <Table.Cell>Cloudflare</Table.Cell>
              <Table.Cell>Hosting, CDN, DNS, transactional email</Table.Cell>
              <Table.Cell>
                Request metadata (IPs in transit), email address
              </Table.Cell>
            </Table.Row>
            <Table.Row>
              <Table.Cell>Polar</Table.Cell>
              <Table.Cell>Payments (merchant of record)</Table.Cell>
              <Table.Cell>
                Billing details — card numbers never reach stubs.tv
              </Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table.Root>
        <Text size="3" color="gray">
          Titles you search for or import are looked up at TheTVDB, the
          metadata source. Those requests come from our server and don&apos;t
          say who they are for.
        </Text>

        <Heading size="4">Cookies</Heading>
        <Text size="3" color="gray">
          The session cookie that keeps you signed in. If you sign up on your
          way to something, like importing, a second one remembers where for
          up to a day. Both are strictly necessary, nothing to consent to, so
          there is no cookie banner.
          Your browser also keeps your theme and the last few titles you
          found through search. Those stay on your device, and signing out
          clears the titles.
        </Text>

        <Heading size="4">Your rights</Heading>
        <Text size="3" color="gray">
          You can have a full copy of your data, or have your account and
          everything in it permanently deleted, at any time — both are
          self-serve in Settings → Account, on every plan. The export is one
          JSON file with your profile, follows, watch history, ratings, and
          imports. Deletion is real deletion: the account row cascades
          through everything you created, with no retention copy. If you paid
          through Polar, they keep anonymized order records they are legally
          required to hold as merchant of record. Prefer email? privacy@stubs.tv
          works too.
        </Text>

        <Heading size="4">Lawful basis and contact</Heading>
        <Text size="3" color="gray">
          Account data is processed to provide the service you signed up for
          (contract). One thing is optional and only happens if you ask for it
          (consent): an email when an import is done. You ask per import, and
          it says how many titles there were, not which. Anything else optional
          would be added to this page first. Questions: privacy@stubs.tv.
        </Text>
      </Flex>
    </Container>
  );
}
