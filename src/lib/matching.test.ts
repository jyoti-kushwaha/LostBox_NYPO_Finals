import { describe, expect, it } from "vitest";
import { distanceMeters, findMatches, matchesQuery, scorePair, type Matchable } from "./matching";

const lostBottle: Matchable = {
  id: "a",
  kind: "lost",
  title: "Blue Milton water bottle",
  category: "bottles",
  address: "Greenwood School, Sector 21, New Delhi",
  spot: "Library, 2nd floor",
  happenedOn: "2026-12-02",
  description: "Steel bottle with a cricket sticker.",
};

const foundBottle: Matchable = {
  id: "b",
  kind: "found",
  title: "Blue steel flask",
  category: "bottles",
  address: "Greenwood School, Sector 21, New Delhi",
  spot: "Library reading room",
  happenedOn: "2026-12-03",
  description: "Has a cricket sticker and a dent.",
};

describe("scorePair", () => {
  it("matches a lost blue bottle with a found blue bottle nearby", () => {
    const result = scorePair(lostBottle, foundBottle);
    expect(result).not.toBeNull();
    expect(result?.strength).toBe("strong");
    expect(result?.reasons).toContain("Both blue");
    expect(result?.reasons.join(" ")).toMatch(/bottle/);
  });

  it("never pairs two lost items", () => {
    expect(scorePair(lostBottle, { ...foundBottle, kind: "lost" })).toBeNull();
  });

  it("rejects items found well before they were lost", () => {
    expect(scorePair(lostBottle, { ...foundBottle, happenedOn: "2026-11-20" })).toBeNull();
  });

  it("rejects a different colour of the same thing", () => {
    const red = { ...foundBottle, title: "Red steel flask", description: "Plain." };
    expect(scorePair(lostBottle, red)).toBeNull();
  });

  it("rejects unrelated items", () => {
    const calculator: Matchable = {
      ...foundBottle,
      title: "Black Casio calculator",
      category: "electronics",
      spot: "Physics lab",
      description: "Scientific calculator.",
    };
    expect(scorePair(lostBottle, calculator)).toBeNull();
  });

  it("does not match on category and colour alone", () => {
    const earbuds: Matchable = {
      ...foundBottle, title: "Black earbuds in a case", category: "electronics",
      spot: "Canteen", description: "Wireless, charging case.",
    };
    const calculator: Matchable = {
      ...lostBottle, title: "Black Casio calculator", category: "electronics",
      spot: "Physics lab", description: "Scientific.",
    };
    expect(scorePair(calculator, earbuds)).toBeNull();
  });
});

describe("different categories", () => {
  it("needs strong word overlap, not one shared generic word", () => {
    const earbuds: Matchable = {
      ...foundBottle, title: "Black earbuds in a case", category: "electronics",
      spot: "Canteen", description: "Wireless earbuds in a black charging case.",
    };
    const glasses: Matchable = {
      ...lostBottle, title: "Spectacles in a brown case", category: "accessories",
      spot: "Auditorium", description: "Thin black frame. The case has a zip.",
    };
    expect(scorePair(glasses, earbuds)).toBeNull();
  });

  it("still matches the same object filed under another category", () => {
    const filedAsOther = { ...foundBottle, category: "other", title: "Blue Milton steel bottle" };
    expect(scorePair(lostBottle, filedAsOther)).not.toBeNull();
  });
});

describe("map pins", () => {
  const pinnedLost = { ...lostBottle, lat: 28.5355, lng: 77.241 };

  it("mentions how close two pins are", () => {
    const result = scorePair(pinnedLost, { ...foundBottle, lat: 28.5357, lng: 77.2412 });
    expect(result?.reasons).toContain("Pinned 30 m apart");
  });

  it("rejects pins in different towns", () => {
    expect(scorePair(pinnedLost, { ...foundBottle, lat: 19.076, lng: 72.8777 })).toBeNull();
  });

  it("measures distance in metres", () => {
    expect(Math.round(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) / 1000)).toBe(111);
  });
});

describe("findMatches", () => {
  it("returns the best candidates first", () => {
    const weaker = { ...foundBottle, id: "c", title: "Water bottle", description: "" };
    const results = findMatches(lostBottle, [weaker, foundBottle]);
    expect(results.map((r) => r.item.id)).toEqual(["b", "c"]);
  });
});

describe("matchesQuery", () => {
  it("finds items by synonym, word prefix and area", () => {
    expect(matchesQuery(foundBottle, "bottle")).toBe(true);
    expect(matchesQuery(foundBottle, "libr")).toBe(true);
    expect(matchesQuery(foundBottle, "greenwood")).toBe(true);
    expect(matchesQuery(foundBottle, "calculator")).toBe(false);
  });
});
