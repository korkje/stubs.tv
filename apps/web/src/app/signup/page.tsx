import Link from "next/link";
import {
  Button,
  Callout,
  Flex,
  Text,
  Link as RadixLink,
} from "@radix-ui/themes";
import { AuthPage } from "@/components/auth/AuthPage";
import { AuthEmailField } from "@/components/auth/AuthEmailField";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { PasswordField } from "@/components/auth/PasswordField";
import { Turnstile } from "@/components/auth/Turnstile";
import { turnstileSiteKey } from "@/lib/auth/captcha";
import { enabledProviders } from "@/lib/auth/providers";
import { passwordChosenByEmail } from "@/lib/auth/signup-mode";
import { signout } from "@/app/login/actions";
import { isSelfHosted } from "@/lib/self-hosted";
import { safeNext } from "@/lib/redirects";
import { createClient } from "@/lib/supabase/server";
import { signup } from "./actions";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const error = params.error;
  const next = safeNext(params.next);

  // Already signed in? Unlike /login (where continuing silently is what a
  // returning visitor wants), silently entering the app here reads as
  // "account created" when nothing happened. Say what's true and offer the
  // two honest ways forward.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    return (
      <AuthPage title="You already have an account">
        <Text size="3" color="gray">
          You&apos;re signed in as <strong>{user.email}</strong>. To create a
          separate account, sign out first.
        </Text>
        <Flex gap="3">
          <Button size="3" asChild>
            <Link href={next ?? "/app"}>Continue to the app</Link>
          </Button>
          <form action={signout}>
            <Button size="3" variant="soft" type="submit">
              Sign out
            </Button>
          </form>
        </Flex>
      </AuthPage>
    );
  }

  // With confirmation mail on, the password is chosen from the mail, by
  // whoever controls the mailbox (ADR-0025). Without it there's no mail to
  // move it to, so the form keeps asking.
  const byEmail = await passwordChosenByEmail();

  return (
    <AuthPage
      title="Create an account"
      lead={
        <>
          {!isSelfHosted() && (
            <Text size="2" color="gray">
              It starts out read-only. Pick a plan when you want to start
              tracking; the annual plan&apos;s first month is free.
            </Text>
          )}
          <Text size="2" color="gray">
            Already have an account?{" "}
            <RadixLink asChild>
              <Link
                href={
                  next ? `/login?next=${encodeURIComponent(next)}` : "/login"
                }
              >
                Sign in
              </Link>
            </RadixLink>
          </Text>
        </>
      }
    >
      {error && (
        <Callout.Root color="red">
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}
      <Flex direction="column" gap="3">
        {/* One tap, no verification email — the preferred door. */}
        <OAuthButtons providers={enabledProviders()} next={next} />
        <form>
          {next && <input type="hidden" name="next" value={next} />}
          <Flex direction="column" gap="3">
            <label>
              <Text as="div" size="2" mb="1" weight="medium">
                Email
              </Text>
              {/* Shared with the other auth pages so a typed address
                      survives hopping between them. */}
              <AuthEmailField />
            </label>
            {byEmail ? (
              <Text size="2" color="gray">
                We&apos;ll email you a link. Open it to choose your password,
                and you&apos;re in.
              </Text>
            ) : (
              <label>
                <Text as="div" size="2" mb="1" weight="medium">
                  Password
                </Text>
                <PasswordField autoComplete="new-password" />
              </label>
            )}
            <div>
              <Turnstile siteKey={turnstileSiteKey()} />
              <Flex mt="2">
                <Button size="3" style={{ width: "100%" }} formAction={signup}>
                  {byEmail ? "Email me a link" : "Create account"}
                </Button>
              </Flex>
            </div>
          </Flex>
        </form>
      </Flex>
    </AuthPage>
  );
}
