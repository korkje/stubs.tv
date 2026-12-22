import "server-only";

import { redirect } from "next/navigation";
import { accessFor } from "@/lib/billing/access";
import { createClient } from "@/lib/supabase/server";
import { isSelfHosted } from "@/lib/self-hosted";

/**
 * Auth + entitlement gate for mutating actions. comp, paid and accounts in
 * their trial pass (ADR-0027); anything else — including a missing profile
 * row — is read-only and sent to the plans page rather than thrown, because
 * a paywall hit is a designed funnel event, not a failure; a thrown error
 * would surface as the generic error boundary. Self-hosted instances have
 * no paywall: any signed-in account passes (ADR-0019).
 *
 * This is deliberately app-layer only: RLS already scopes every write to
 * the caller's own rows, so a free user forging PostgREST calls can only
 * pollute their own history. If that ever becomes an abuse target, split
 * the FOR ALL policies per-command with a plan check.
 */
export async function requireWriteAccess() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: profile },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("plan, trial_ends_at").maybeSingle(),
  ]);

  if (!user) throw new Error("Not signed in");
  if (!isSelfHosted() && accessFor(profile) === "read-only") {
    redirect("/app/plans");
  }

  return { supabase, userId: user.id };
}
