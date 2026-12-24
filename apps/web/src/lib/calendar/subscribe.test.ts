import { expect, it } from "vitest";
import { subscribeLinks } from "./subscribe";

it("hands each calendar the feed as a subscription", () => {
  const links = subscribeLinks("https://stubs.tv/api/calendar/abc.ics");
  const feed = "webcal://stubs.tv/api/calendar/abc.ics";
  expect(links.apple).toBe(feed);
  expect(new URL(links.google).searchParams.get("cid")).toBe(feed);
  expect(new URL(links.outlook).searchParams.get("url")).toBe(feed);
});
