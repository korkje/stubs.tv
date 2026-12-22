import { describe, expect, it } from "vitest";
import { distinctShows, shownStatus } from "./limits";

describe("distinctShows", () => {
  it("counts shows named only by a watched episode, and each show once", () => {
    const shows = [{ tvdb: 1 }, { tvdb: 2 }];
    const watches = [{ tvdb: 2 }, { tvdb: 3 }, { tvdb: 3 }, { tvdb: 4 }];
    expect(distinctShows(shows, watches)).toBe(4);
  });
});

describe("shownStatus", () => {
  const now = Date.parse("2027-01-10T12:00:00Z");
  const job = (status: string, created_at: string) => ({ status, created_at });

  it("shows an import being prepared as queued, until it is clearly dead", () => {
    expect(shownStatus(job("preparing", "2027-01-10T11:50:00Z"), now)).toBe(
      "queued"
    );
    expect(shownStatus(job("preparing", "2027-01-10T11:44:00Z"), now)).toBe(
      "failed"
    );
  });

  it("leaves every other status alone", () => {
    for (const status of ["queued", "running", "done", "failed"]) {
      expect(shownStatus(job(status, "2020-01-01T00:00:00Z"), now)).toBe(status);
    }
  });
});
