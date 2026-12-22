import "server-only";

import { createClient } from "./server";

/** The signed-in user's id, or null. */
export async function signedInUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}
