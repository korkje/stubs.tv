import { Container, Flex, VisuallyHidden } from "@radix-ui/themes";
import { StatsFadeIn } from "@/components/stats/StatsFadeIn";
import { StatsHeader } from "@/components/stats/StatsHeader";

/** About what most people's heatmap comes to, and it fits a phone. */
const DECADES = 7;
const GENRES = 12;

/**
 * The heatmap before its numbers: the same grid, with a wave of light running
 * across it. The squares then light up where they stand (`eras-arrive`). The
 * wave holds back at first, so a quick answer only ever shows a still grid.
 */
export default function StatsLoading() {
  return (
    // data-pending keeps the footer away until there is something to credit
    // (globals.css), as DelayedSpinner does.
    <Container size="3" px="4" data-pending>
      <StatsFadeIn loading>
      <Flex direction="column" gap="5">
        <StatsHeader />
        <VisuallyHidden role="status">Loading</VisuallyHidden>
        <table
          aria-hidden
          className="eras eras-loading"
          style={{ "--eras-decades": DECADES } as React.CSSProperties}
        >
          <thead>
            <tr>
              <td />
              {Array.from({ length: DECADES }, (_, column) => (
                <th key={column}>
                  <span className="eras-label">&nbsp;</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: GENRES }, (_, row) => (
              <tr key={row}>
                <th>
                  {/* Uneven, like words. */}
                  <span
                    className="eras-word"
                    style={{ width: `${45 + ((row * 37) % 45)}%` }}
                  />
                </th>
                {Array.from({ length: DECADES }, (_, column) => (
                  <td key={column}>
                    <span
                      className="eras-cell"
                      style={
                        {
                          "--eras-step": column + row,
                          // Not all bulbs burn alike.
                          "--eras-glow": 0.3 + ((row * 5 + column * 3) % 7) / 10,
                        } as React.CSSProperties
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Flex>
      </StatsFadeIn>
    </Container>
  );
}
