import Link from "next/link";
import { Button, Flex, Text, Link as RadixLink } from "@radix-ui/themes";
import { AuthPage } from "@/components/auth/AuthPage";

/**
 * Shared "we sent you something" page. Signup lands here after the
 * confirmation mail; the reset flow passes ?flow=reset so the copy describes
 * the link the user is actually waiting for.
 */
export default async function CheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ flow?: string }>;
}) {
  const { flow } = await searchParams;
  const reset = flow === "reset";

  return (
    <AuthPage title="Check your email">
      <Flex direction="column" gap="3">
        <Text>
          {reset
            ? "If that address has an account, we just sent it a link to set a new password."
            : "We sent you a link. Open it to choose your password, and you're signed in."}
        </Text>
        <Text size="2" color="gray">
          {reset
            ? "Nothing arriving? Check spam, or request another link."
            : "Nothing arriving? Check spam, or try signing up again to resend the link."}
        </Text>
        <Flex>
          <Button variant="soft" asChild>
            <Link href="/login">Back to sign in</Link>
          </Button>
        </Flex>
      </Flex>

      {reset && (
        <Text size="2" color="gray">
          Still nothing?{" "}
          <RadixLink asChild>
            <Link href="/forgot-password">Request another link</Link>
          </RadixLink>
        </Text>
      )}
    </AuthPage>
  );
}
