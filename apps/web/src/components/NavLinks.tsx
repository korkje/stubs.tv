"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Link as RadixLink } from "@radix-ui/themes";

const LINKS = [
  { href: "/app", label: "Feed", isActive: (path: string) => path === "/app" },
  {
    href: "/app/library",
    label: "Library",
    isActive: (path: string) => path.startsWith("/app/library"),
  },
  {
    href: "/app/stats",
    label: "Stats",
    isActive: (path: string) => path.startsWith("/app/stats"),
  },
];

/** Tells the styles that the page behind this link is on its way, so the
 *  underline moves on the tap and not when the page arrives. */
function Label({ children }: { children: string }) {
  const { pending } = useLinkStatus();
  return <span data-going={pending}>{children}</span>;
}

/**
 * Follows the link as the finger lifts. Safari otherwise waits to see what the
 * tap was, and drops the click if it could be half a double tap or the page
 * changed under it, as it does while another page is coming in.
 */
function followOnLift(event: React.TouchEvent<HTMLAnchorElement>) {
  const touch = event.changedTouches[0];
  const over = document.elementFromPoint(touch.clientX, touch.clientY);
  if (!event.cancelable || !event.currentTarget.contains(over)) return;
  // No click of Safari's own after this one.
  event.preventDefault();
  event.currentTarget.click();
}

/**
 * The header nav. The section you are on keeps the same underline the links
 * already show on hover — one visual, two meanings: "you can go here" and
 * "you are here". Detail pages light up nothing: they are reached from
 * anywhere. Search is not a section but a button in the bar (NavBar).
 */
export function NavLinks() {
  const pathname = usePathname();

  return (
    <>
      {LINKS.map(({ href, label, isActive }) => {
        const active = isActive(pathname);

        return (
          <RadixLink
            key={href}
            asChild
            size="2"
            color="gray"
            highContrast
            className="nav-link nav-target"
            underline={active ? "always" : "hover"}
            // The stock decoration color is built for body links and nearly
            // vanishes at this size — amber ink makes "you are here" legible
            // without changing the underline itself.
            style={active ? { textDecorationColor: "var(--amber-9)" } : undefined}
          >
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              onTouchEnd={followOnLift}
            >
              <Label>{label}</Label>
            </Link>
          </RadixLink>
        );
      })}
    </>
  );
}
