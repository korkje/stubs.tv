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
import { Turnstile } from "@/components/auth/Turnstile";
import { CAPTCHA_FAILED, turnstileSiteKey } from "@/lib/auth/captcha";
import { RATE_LIMITED } from "@/lib/auth/rate-limit";
import { requestPasswordReset } from "./actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  // Reading the request keeps this page dynamic, so the Turnstile site key
  // is read at request time rather than baked in at build time.
  const { error } = await searchParams;

  return (
    <AuthPage title="Reset your password">
      {/* A code, not text: nothing from the URL is shown. */}
      {error === "captcha" && (
        <Callout.Root color="red">
          <Callout.Text>{CAPTCHA_FAILED}</Callout.Text>
        </Callout.Root>
      )}
      {error === "rate" && (
        <Callout.Root color="red">
          <Callout.Text>{RATE_LIMITED}</Callout.Text>
        </Callout.Root>
      )}
      <form action={requestPasswordReset}>
        <Flex direction="column" gap="3">
          <Text size="2" color="gray">
            Enter the address you signed up with and we will send you a link to
            set a new password.
          </Text>
          <label>
            <Text as="div" size="2" mb="1" weight="medium">
              Email
            </Text>
            {/* Shared with the other auth pages so a typed address
                    survives hopping between them. */}
            <AuthEmailField />
          </label>
          <div>
            <Turnstile siteKey={turnstileSiteKey()} />
            <Flex mt="2">
              <Button size="3" style={{ width: "100%" }} type="submit">
                Send reset link
              </Button>
            </Flex>
          </div>
        </Flex>
      </form>

      <Text size="2" color="gray">
        Remembered it?{" "}
        <RadixLink asChild>
          <Link href="/login">Back to sign in</Link>
        </RadixLink>
      </Text>
    </AuthPage>
  );
}
