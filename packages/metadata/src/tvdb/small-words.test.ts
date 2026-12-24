import { describe, expect, it } from "vitest";
import { withoutSmallWords } from "./small-words";

describe("withoutSmallWords", () => {
  it("leaves out the small words, whatever is written around them", () => {
    expect(withoutSmallWords("The Keeper of the Lamp by the Sea")).toBe(
      "Keeper Lamp Sea"
    );
    expect(withoutSmallWords("Salt, or: The Lamp")).toBe("Salt, Lamp");
  });

  it("has nothing else to try without any, or with nothing but", () => {
    expect(withoutSmallWords("Paper Moonrise")).toBeNull();
    expect(withoutSmallWords("It")).toBeNull();
    expect(withoutSmallWords("The Who")).toBe("Who");
  });
});
