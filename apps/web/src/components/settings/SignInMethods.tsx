import {
  Badge,
  Button,
  Callout,
  Flex,
  Text,
} from "@radix-ui/themes";
import type { UserIdentity } from "@supabase/supabase-js";
import {
  OAUTH_PROVIDER_LABELS,
  type OAuthProvider,
} from "@/lib/auth/providers";
import {
  linkProvider,
  sendPasswordEmail,
  unlinkEmailLogin,
  unlinkProvider,
} from "@/lib/settings/actions";
import { SettingsSection } from "./SettingsSection";

/**
 * Settings → Account → "Sign-in methods": one row per way into the account,
 * each showing the email it is tied to. Email/password is a row like any
 * other: set up and changed through an emailed link (sendPasswordEmail —
 * there is no in-place password form), disconnectable like a provider.
 * Connect attaches a provider to *this* account whatever its email — the
 * escape hatch for Apple relay addresses, where email matching can never
 * link automatically (docs/plans/oauth-login.md, collision matrix).
 * Disconnect hides on the last remaining method; the server enforces the
 * same rule (GoTrue for providers, remove_email_login for email/password).
 */
export function SignInMethods({
  identities,
  enabled,
  email,
  linked,
  unlinked,
  emailSent,
  linkError,
}: {
  identities: UserIdentity[];
  enabled: OAuthProvider[];
  email: string;
  linked: boolean;
  unlinked: boolean;
  emailSent: boolean;
  linkError?: string;
}) {
  const connected = new Set(identities.map((identity) => identity.provider));
  const hasPassword = connected.has("email");
  const canDisconnect = identities.length >= 2;

  const identityEmail = (provider: string) =>
    identities.find((i) => i.provider === provider)?.identity_data?.email as
      | string
      | undefined;

  // Connected providers always show (even if since removed from the env);
  // connectable ones only when this deployment offers them.
  const providers = [
    ...new Set<OAuthProvider>([
      ...enabled,
      ...(["google", "apple"] as const).filter((p) => connected.has(p)),
    ]),
  ];

  return (
    <SettingsSection
      title="Sign-in methods"
      // Named before any Connect: a provider linked here joins this account
      // for good, so it has to be the one you meant (ADR-0023).
      description={
        email && (
          <>
            Signed in as{" "}
            <Text weight="medium" style={{ overflowWrap: "anywhere" }}>
              {email}
            </Text>
          </>
        )
      }
    >
      <Flex direction="column" gap="4">
        {linked && (
          <Callout.Root color="green">
            <Callout.Text>Connected.</Callout.Text>
          </Callout.Root>
        )}
        {unlinked && (
          <Callout.Root color="green">
            <Callout.Text>Disconnected.</Callout.Text>
          </Callout.Root>
        )}
        {emailSent && (
          <Callout.Root color="green">
            <Callout.Text>
              Check your inbox — we sent {email} a link to set your password.
            </Callout.Text>
          </Callout.Root>
        )}
        {linkError && (
          <Callout.Root color="red">
            <Callout.Text>{linkError}</Callout.Text>
          </Callout.Root>
        )}

        <Method name="Email & password" detail={hasPassword ? email : null}>
          <form action={sendPasswordEmail}>
            <Button type="submit" variant="soft">
              {hasPassword ? "Change password" : "Set up"}
            </Button>
          </form>
          {hasPassword && canDisconnect && (
            <form action={unlinkEmailLogin}>
              <DisconnectButton />
            </form>
          )}
        </Method>

        {providers.map((provider) => (
          <Method
            key={provider}
            name={OAUTH_PROVIDER_LABELS[provider]}
            detail={
              connected.has(provider)
                ? (identityEmail(provider) ?? "Connected")
                : null
            }
          >
            {!connected.has(provider) ? (
              <form action={linkProvider}>
                <input type="hidden" name="provider" value={provider} />
                <Button type="submit" variant="soft">
                  Connect
                </Button>
              </form>
            ) : canDisconnect ? (
              <form action={unlinkProvider}>
                <input type="hidden" name="provider" value={provider} />
                <DisconnectButton />
              </form>
            ) : (
              <Badge color="green">Connected</Badge>
            )}
          </Method>
        ))}

        <Text as="p" size="1" color="gray">
          Setting or changing the password happens through a link emailed to{" "}
          {email}. Connecting adds another way into this same account —
          including a Google or Apple account with a different email address.
        </Text>
      </Flex>
    </SettingsSection>
  );
}

/**
 * One way in. The name's basis is what makes a row with two buttons break
 * onto a second line on a phone instead of squeezing either side.
 */
function Method({
  name,
  detail,
  children,
}: {
  name: string;
  detail: string | null;
  children: React.ReactNode;
}) {
  return (
    <Flex align="center" justify="between" wrap="wrap" gapX="3" gapY="2">
      <Flex direction="column" flexGrow="1" flexBasis="200px" minWidth="0">
        <Text size="2" weight="medium">
          {name}
        </Text>
        {detail && (
          <Text size="1" color="gray" style={{ overflowWrap: "anywhere" }}>
            {detail}
          </Text>
        )}
      </Flex>
      <Flex gap="2" flexShrink="0">
        {children}
      </Flex>
    </Flex>
  );
}

/** Gray, not red: it is undone by connecting again. */
function DisconnectButton() {
  return (
    <Button type="submit" variant="soft" color="gray">
      Disconnect
    </Button>
  );
}
