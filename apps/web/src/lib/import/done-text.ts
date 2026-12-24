// What the "your import is done" email says (ADR-0030). Numbers only: which
// titles someone watched stays out of their inbox.

import type { Email } from "../email";

export interface DoneNumbers {
  /** Put in the library by this import. */
  added: number;
  /** Sure, and waiting for a yes. */
  ready: number;
  /** Waiting for an answer. */
  open: number;
}

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!
  );

export function doneEmail(
  source: string,
  { added, ready, open }: DoneNumbers,
  url: string
): Email {
  const waits = ready + open > 0;
  const subject = waits
    ? `Your import from ${source} is ready for you`
    : `Your import from ${source} is done`;
  const lines = [
    waits
      ? `We have looked up everything in your import from ${source}.`
      : `Your import from ${source} is done.`,
    added > 0 && `${count(added, "title is", "titles are")} in your library.`,
    ready > 0 && `${count(ready, "title is", "titles are")} ready to add.`,
    open > 0 &&
      `${count(open, "title needs", "titles need")} an answer from you.`,
    !waits && added === 0 && "There was nothing new in it.",
  ].filter((line) => typeof line === "string");
  const why =
    "You asked for this email when you started the import. It is the only one we send about it.";

  return {
    subject,
    text: [lines.join("\n"), `Open the import: ${url}`, why].join("\n\n"),
    html: html(lines, url, why),
  };
}

/** Looks like the sign-in emails in supabase/templates. */
const html = (lines: string[], url: string, why: string) => `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <style>
      @media (prefers-color-scheme: dark) {
        .email-bg { background-color: #1b1a17 !important; }
        .card { background-color: #222220 !important; border-color: #35342f !important; }
        .text, .brand-name { color: #eeeeec !important; }
        .muted { color: #9c9b93 !important; }
        .rule { border-color: #35342f !important; }
      }
      [data-ogsc] .text, [data-ogsc] .brand-name { color: #eeeeec !important; }
      [data-ogsc] .muted { color: #9c9b93 !important; }
      [data-ogsb] .email-bg { background-color: #1b1a17 !important; }
      [data-ogsb] .card { background-color: #222220 !important; border-color: #35342f !important; }
      [data-ogsb] .btn { background-color: #ffc53d !important; }
      [data-ogsc] .btn a { color: #21201c !important; }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:#f9f9f8;" class="email-bg">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="email-bg" style="background-color:#f9f9f8;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="card" style="max-width:480px;background-color:#ffffff;border:1px solid #e9e8e6;border-radius:12px;padding:32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
            <tr>
              <td style="padding-bottom:16px;">
                <span class="brand-name" style="font-size:20px;font-weight:700;color:#21201c;">stubs&#8288;<span style="color:#e2a336;">.tv</span></span>
              </td>
            </tr>
            <tr>
              <td class="text" style="font-size:15px;line-height:1.6;color:#21201c;padding-bottom:24px;">
                ${lines.map(escape).join("<br>\n                ")}
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:24px;">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td class="btn" style="background-color:#ffc53d;border-radius:8px;">
                      <a href="${escape(url)}" style="display:inline-block;color:#21201c;font-size:15px;font-weight:600;text-decoration:none;padding:10px 20px;">Open the import</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td class="muted rule" style="font-size:12px;line-height:1.6;color:#82827c;border-top:1px solid #e9e8e6;padding-top:16px;">
                ${escape(why)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
