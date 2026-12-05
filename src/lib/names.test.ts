import { describe, expect, it } from "vitest";
import { initialOf, shortName } from "./names";

describe("shortName", () => {
  it("shortens a Google profile name to first name and initial", () => {
    expect(shortName("Riya", "Sharma", "Riya Sharma")).toBe("Riya S.");
  });

  it("falls back to the full name's first word, then a generic name", () => {
    expect(shortName(undefined, undefined, "Kabir Mehta")).toBe("Kabir");
    expect(shortName(undefined, undefined, undefined)).toBe("Lostbox member");
  });
});

describe("initialOf", () => {
  it("returns an uppercase first letter", () => {
    expect(initialOf(" riya")).toBe("R");
  });
});
