import { Box, Flex, Grid, Heading, Text } from "@radix-ui/themes";

/**
 * One topic on the settings page: what it is on the left, its controls on
 * the right, stacked on phones. A hairline between sections does the
 * separating (`.settings-section` in globals.css), so no topic needs a box.
 */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Grid
      asChild
      columns={{ initial: "minmax(0, 1fr)", sm: "240px minmax(0, 1fr)" }}
      gapX="7"
      gapY="4"
      py="6"
      className="settings-section"
    >
      <section>
        <Flex direction="column" gap="1">
          <Heading as="h2" size="3">
            {title}
          </Heading>
          {description && (
            <Text as="div" size="2" color="gray">
              {description}
            </Text>
          )}
        </Flex>
        <Box>{children}</Box>
      </section>
    </Grid>
  );
}
