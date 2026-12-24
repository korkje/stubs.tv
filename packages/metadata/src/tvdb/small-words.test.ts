import { describe, expect, it } from "vitest";
import { withoutSmallWords } from "./small-words";

describe("withoutSmallWords", () => {
  it("leaves out the small words, whatever is written around them", () => {
    expect(withoutSmallWords("Seeking a Friend for the End of the World")).toBe(
      "Seeking Friend End World"
    );
    expect(withoutSmallWords("Salt, or: The Lamp")).toBe("Salt, Lamp");
  });

  it("has nothing else to try without any, or with nothing but", () => {
    expect(withoutSmallWords("Paper Moonrise")).toBeNull();
    expect(withoutSmallWords("It")).toBeNull();
    expect(withoutSmallWords("The Who")).toBe("Who");
  });
});
