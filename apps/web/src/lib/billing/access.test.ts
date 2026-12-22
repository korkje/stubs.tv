import { describe, expect, it } from "vitest";
import { accessFor, trialEndsSoon } from "./access";

const now = new Date("2027-01-10T12:00:00Z");
const past = "2027-01-10T11:59:59Z";
const future = "2027-01-10T12:00:01Z";
const at = (plan: string, trial_ends_at: string | null) => ({
  plan,
  trial_ends_at,
});

describe("accessFor", () => {
  it("gives comp and paid full access whatever the date says", () => {
    for (const plan of ["comp", "paid"]) {
      for (const date of [null, past, future]) {
        expect(accessFor(at(plan, date), now)).toBe("full");
      }
    }
  });

  it("follows the date on a free account", () => {
    expect(accessFor(at("free", future), now)).toBe("trial");
    expect(accessFor(at("free", past), now)).toBe("read-only");
    expect(accessFor(at("free", null), now)).toBe("read-only");
  });

  it("is over at the exact moment it ends", () => {
    expect(accessFor(at("free", now.toISOString()), now)).toBe("read-only");
  });

  it("reads the offset format Postgres answers with", () => {
    expect(accessFor(at("free", "2027-01-10T13:00:01+01:00"), now)).toBe(
      "trial"
    );
  });

  it("gives nothing without a profile, or on a date it can't read", () => {
    expect(accessFor(null, now)).toBe("read-only");
    expect(accessFor(undefined, now)).toBe("read-only");
    expect(accessFor(at("free", "soon"), now)).toBe("read-only");
  });
});

describe("trialEndsSoon", () => {
  it("speaks up in the last seven days only", () => {
    expect(trialEndsSoon(at("free", "2027-01-17T12:00:01Z"), now)).toBe(false);
    expect(trialEndsSoon(at("free", "2027-01-17T12:00:00Z"), now)).toBe(true);
    expect(trialEndsSoon(at("free", future), now)).toBe(true);
    expect(trialEndsSoon(at("free", past), now)).toBe(false);
  });

  it("stays quiet for accounts with a plan", () => {
    expect(trialEndsSoon(at("paid", future), now)).toBe(false);
    expect(trialEndsSoon(null, now)).toBe(false);
  });
});
