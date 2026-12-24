import { Button, Flex, Separator, Text } from "@radix-ui/themes";
import { OAUTH_PROVIDER_LABELS, type OAuthProvider } from "@/lib/auth/providers";
import { signInWithProvider } from "@/app/login/actions";
import { ProviderMark } from "@/components/ProviderMark";

/**
 * The "Continue with …" buttons shared by login and signup — rendered only
 * for providers named in AUTH_PROVIDERS, so a bare self-hosted instance
 * shows none of this. Plain forms into one server action: the OAuth dance
 * is a redirect, no client JS needed. `next` rides along into the
 * /auth/callback round trip.
 */
export function OAuthButtons({
  providers,
  next,
}: {
  providers: OAuthProvider[];
  next?: string | null;
}) {
  if (providers.length === 0) return null;

  return (
    <Flex direction="column" gap="3">
      {providers.map((provider) => (
        <form key={provider} action={signInWithProvider}>
          <input type="hidden" name="provider" value={provider} />
          {next && <input type="hidden" name="next" value={next} />}
          <Button
            type="submit"
            size="3"
            variant="surface"
            color="gray"
            highContrast
            style={{ width: "100%" }}
          >
            <ProviderMark provider={provider} />
            Continue with {OAUTH_PROVIDER_LABELS[provider]}
          </Button>
        </form>
      ))}
      <Flex align="center" gap="3">
        <Separator size="4" style={{ flex: 1 }} />
        <Text size="1" color="gray">
          or
        </Text>
        <Separator size="4" style={{ flex: 1 }} />
      </Flex>
    </Flex>
  );
}
