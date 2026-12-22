import Link from "next/link";
import { Callout, Container, Link as RadixLink } from "@radix-ui/themes";

/**
 * Shown across /app when the account is read-only, and in the last week of a
 * trial, when `trialEnds` carries the date. The rest of the trial goes
 * unmentioned: there is nothing to act on yet, and no countdown (ADR-0027).
 */
export function AccessBanner({ trialEnds }: { trialEnds?: string }) {
  return (
    // flexGrow 0: Container defaults to flex-grow 1, and inside the /app
    // layout's full-height column that made the banner absorb half the
    // viewport — centering the page below it, and reflowing visibly in
    // Chrome as streamed content arrived.
    <Container size="3" px="4" pt="5" flexGrow="0">
      <Callout.Root color={trialEnds ? "gray" : "amber"}>
        <Callout.Text>
          {trialEnds
            ? `Your trial runs until ${trialEnds}. `
            : "Your account is read-only. "}
          <RadixLink asChild>
            <Link href="/app/plans">Choose a plan</Link>
          </RadixLink>{" "}
          to keep tracking{trialEnds && " after that"}.
        </Callout.Text>
      </Callout.Root>
    </Container>
  );
}
