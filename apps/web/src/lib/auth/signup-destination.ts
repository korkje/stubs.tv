import { cookies } from "next/headers";
import { safeNext } from "@/lib/redirects";

/**
 * Where someone was headed when they signed up, kept until they open the link
 * in the confirmation mail. The mail is the same for everyone and can't carry
 * it, so without this a person who came to import lands on an empty feed.
 *
 * A cookie holds it, so it only works in the browser they signed up in. In
 * another one they land on the feed, as everyone did before.
 */
const NAME = "signup-next";
/** Only the confirmation page reads it, so nothing else is sent it. */
const PATH = "/auth/confirm";
/** As long as a confirmation link could reasonably wait to be opened. */
const MAX_AGE = 24 * 60 * 60;

/** Remembers the destination, or forgets an earlier one when there is none. */
export async function rememberDestination(next: string | null): Promise<void> {
  const jar = await cookies();
  if (!next) {
    jar.delete({ name: NAME, path: PATH });
    return;
  }
  jar.set(NAME, next, {
    path: PATH,
    maxAge: MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    // Not `secure`, for the same reason as the auth cookies
    // (lib/supabase/cookies.ts). It only ever holds a path on this site.
  });
}

/** The remembered destination, checked again: a cookie is user input. */
export async function rememberedDestination(): Promise<string | null> {
  return safeNext((await cookies()).get(NAME)?.value);
}
