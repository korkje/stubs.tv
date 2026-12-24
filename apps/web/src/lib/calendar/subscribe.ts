/**
 * Links that open a calendar app on its "subscribe?" question, for a feed URL.
 * webcal:// is what makes them subscribe: Google takes an https address in
 * `cid` for the name of one of its own calendars.
 */
export function subscribeLinks(feedUrl: string) {
  const webcal = feedUrl.replace(/^https?:/, "webcal:");
  return {
    apple: webcal,
    google: `https://calendar.google.com/calendar/r?${new URLSearchParams({ cid: webcal })}`,
    outlook: `https://outlook.live.com/calendar/0/addfromweb?${new URLSearchParams({ url: webcal, name: "stubs.tv" })}`,
  };
}
