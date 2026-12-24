"use client";

import { useState } from "react";
import { Box, Button, Flex, Text } from "@radix-ui/themes";
import { Link2Icon } from "@radix-ui/react-icons";
import { Collapse } from "@/components/Collapse";
import { ProviderMark } from "@/components/ProviderMark";
import { subscribeLinks } from "@/lib/calendar/subscribe";
import { CopyUrlField } from "./CopyUrlField";

/**
 * Ways to subscribe to the calendar feed: a button for each calendar that can
 * be opened with a link, and the link itself for the rest.
 */
export function CalendarSubscribe({ url }: { url: string }) {
  const [other, setOther] = useState(false);
  const links = subscribeLinks(url);

  return (
    <Box width="100%">
      <Flex gap="2" wrap="wrap">
        <Button asChild variant="surface" color="gray" highContrast>
          <a href={links.apple}>
            <ProviderMark provider="apple" />
            Apple Calendar
          </a>
        </Button>
        <Button asChild variant="surface" color="gray" highContrast>
          <a href={links.google} target="_blank" rel="noreferrer">
            <ProviderMark provider="google" />
            Google Calendar
          </a>
        </Button>
        <Button asChild variant="surface" color="gray" highContrast>
          <a href={links.outlook} target="_blank" rel="noreferrer">
            <MicrosoftMark />
            Outlook.com
          </a>
        </Button>
        <Button
          type="button"
          variant="surface"
          color="gray"
          highContrast
          aria-expanded={other}
          onClick={() => setOther(!other)}
        >
          <Link2Icon aria-hidden />
          Other
        </Button>
      </Flex>

      <Collapse>
        {other && (
          <Flex direction="column" gap="2" pt="3">
            <CopyUrlField url={url} />
            <Text as="p" size="2" color="gray">
              Copy the link, then look for &ldquo;Subscribe&rdquo;,
              &ldquo;Add from URL&rdquo; or &ldquo;From the web&rdquo; in your
              calendar. Don&rsquo;t import it as a file: that is a one-time
              copy, and won&rsquo;t get new episodes.
            </Text>
          </Flex>
        )}
      </Collapse>

      <Text as="p" size="2" color="gray" mt="3">
        Google Calendar and Outlook.com are best added from a computer. They
        then show up on your phone too.
      </Text>
    </Box>
  );
}

function MicrosoftMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#F25022" d="M1 1h10.5v10.5H1z" />
      <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
      <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
      <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
    </svg>
  );
}
