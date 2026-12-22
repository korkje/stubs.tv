import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Button,
  Callout,
  Flex,
  Text,
  Link as RadixLink,
} from "@radix-ui/themes";
import { AuthPage } from "@/components/auth/AuthPage";
import { PasswordField } from "@/components/auth/PasswordField";
import { resetPassword } from "./actions";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; error?: string }>;
}) {
  const { token_hash, error } = await searchParams;

  // Without a token there is nothing this page can do — and no form to offer,
  // since the action refuses anything else. An error with no token is the
  // spent-token case, which still has something to say.
  if (!token_hash && !error) {
    redirect("/forgot-password");
  }

  return (
    <AuthPage title="Choose a new password">
      {error && (
        <Callout.Root color="red">
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}

      {/* No token, no form: the action would only reject it, and offering
            one invites the belief that a spent link can be retried. */}
      {token_hash && (
        <form action={resetPassword}>
          <Flex direction="column" gap="3">
            {/* The link carries the token; spending it is the action's job. */}
            <input type="hidden" name="token_hash" value={token_hash} />
            <label>
              <Text as="div" size="2" mb="1" weight="medium">
                New password
              </Text>
              <PasswordField autoComplete="new-password" />
            </label>
            <Flex mt="2">
              <Button size="3" style={{ width: "100%" }} type="submit">
                Set password
              </Button>
            </Flex>
          </Flex>
        </form>
      )}

      <Text size="2" color="gray">
        Link expired?{" "}
        <RadixLink asChild>
          <Link href="/forgot-password">Send a new one</Link>
        </RadixLink>
      </Text>
    </AuthPage>
  );
}
