import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Email the app sends itself (ADR-0030), through the Worker's `send_email`
 * binding. Sign-in emails are Supabase's (ADR-0009). Without the binding, as
 * in Node self-hosting, there is no email and nothing may offer any.
 */

export interface Email {
  subject: string;
  text: string;
  html: string;
}

/** Cloudflare's Email Service binding, as far as we use it. */
interface SendEmail {
  send(
    message: Email & { to: string; from: { email: string; name: string } }
  ): Promise<{ messageId: string }>;
}

/** Codes that say to try again later. The rest would fail again. */
const PASSING = new Set([
  "E_RATE_LIMIT_EXCEEDED",
  "E_DAILY_LIMIT_EXCEEDED",
  "E_INTERNAL_SERVER_ERROR",
  "E_EMAIL_SENDING_NOT_READY",
]);

interface Setup {
  binding: SendEmail;
  from: string;
  /** Where links in an email go. Background work has no address of its own. */
  site: string;
}

function setup(): Setup | null {
  const from = process.env.EMAIL_FROM;
  const site = process.env.SITE_URL;
  if (!from || !site) return null;
  try {
    const { EMAIL } = getCloudflareContext().env as { EMAIL?: SendEmail };
    return EMAIL ? { binding: EMAIL, from, site } : null;
  } catch {
    // Node self-hosting (ADR-0021) has no Cloudflare context.
    return null;
  }
}

/** Whether this instance can send email. Offer none where it can't. */
export function canEmail(): boolean {
  return setup() !== null;
}

/** Sends to one address. "later" if it may work another time. */
export async function sendEmail(
  to: string,
  write: (site: string) => Email
): Promise<"sent" | "later" | "failed"> {
  const ready = setup();
  if (!ready) return "failed";
  try {
    await ready.binding.send({
      ...write(ready.site),
      to,
      from: { email: ready.from, name: "stubs.tv" },
    });
    return "sent";
  } catch (error) {
    const { code } = error as { code?: string };
    // Never the message, which may hold the address.
    console.error(`Email not sent: ${code ?? "no code"}`);
    return code && PASSING.has(code) ? "later" : "failed";
  }
}
