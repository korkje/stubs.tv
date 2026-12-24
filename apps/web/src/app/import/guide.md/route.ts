import { importGuide } from "@/lib/import/guide";
import { requestOrigin } from "@/lib/request-origin";

/** The guide for AI agents. As plain text, since browsers download Markdown. */
export function GET(request: Request) {
  return new Response(importGuide(requestOrigin(request)), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
