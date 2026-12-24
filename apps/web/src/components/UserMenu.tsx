"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Avatar,
  DropdownMenu,
  Flex,
  IconButton,
  VisuallyHidden,
} from "@radix-ui/themes";
import { DownloadIcon, ExitIcon, GearIcon } from "@radix-ui/react-icons";
import { signout } from "@/app/login/actions";
import { clearRecentTitles } from "@/lib/recent-titles";

/**
 * The account menu: settings, imports, theme, sign out. Theme selection
 * lives here rather than on the profile — people legitimately want dark on
 * one machine and light on another, so it stays a device preference
 * (next-themes/localStorage), not a synced setting.
 */
export function UserMenu({
  initial,
  importWaits,
}: {
  initial: string;
  importWaits: boolean;
}) {
  const { theme, setTheme } = useTheme();
  const router = useRouter();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        <IconButton
          variant="ghost"
          radius="full"
          aria-label={
            importWaits
              ? "Account menu, an import waits for you"
              : "Account menu"
          }
          className="user-menu"
          data-waits={importWaits}
        >
          <Avatar
            size="2"
            radius="full"
            fallback={initial}
            variant="soft"
            color="amber"
          />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        align="end"
        // Radix restores focus to the trigger on close, which paints the
        // avatar with a focus ring after every mouse interaction. Keyboard
        // users can Tab back; pointer users lose nothing.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {/* Icons trail on the right so the labels stay flush left.
            The dot says that an import waits for answers. */}
        <DropdownMenu.Item asChild>
          <Link href="/app/settings">
            <Flex align="center" justify="between" gap="5" width="100%">
              Settings <GearIcon />
            </Flex>
          </Link>
        </DropdownMenu.Item>
        <DropdownMenu.Item asChild>
          <Link href="/app/import">
            <Flex align="center" justify="between" gap="5" width="100%">
              <span>
                Imports
                {importWaits && (
                  <>
                    <span className="menu-dot" aria-hidden />
                    <VisuallyHidden>, waiting for you</VisuallyHidden>
                  </>
                )}
              </span>
              <DownloadIcon />
            </Flex>
          </Link>
        </DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Label>Theme</DropdownMenu.Label>
        <DropdownMenu.RadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenu.RadioItem value="system">System</DropdownMenu.RadioItem>
          <DropdownMenu.RadioItem value="light">Light</DropdownMenu.RadioItem>
          <DropdownMenu.RadioItem value="dark">Dark</DropdownMenu.RadioItem>
        </DropdownMenu.RadioGroup>
        <DropdownMenu.Separator />
        <DropdownMenu.Item
          onSelect={async () => {
            clearRecentTitles();
            await signout();
            router.refresh();
          }}
        >
          <Flex align="center" justify="between" gap="5" width="100%">
            Sign out <ExitIcon />
          </Flex>
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
