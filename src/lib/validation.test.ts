import { describe, expect, it } from "vitest";
import { sniffImage } from "./photos";
import {
  cleanText,
  containsContactDetails,
  itemInputFrom,
  validateDisplayName,
  validateItemDraft,
} from "./validation";

const valid = {
  kind: "lost",
  title: "Blue water bottle",
  category: "bottles",
  address: "Greenwood School, Sector 21, New Delhi",
  spot: "Library",
  happenedOn: "2026-12-01",
  description: "Steel, with a sticker.",
};

describe("validateItemDraft", () => {
  it("accepts a complete post", () => {
    const result = validateItemDraft(valid, "2026-12-05");
    expect(result.ok).toBe(true);
  });

  it("rejects phone numbers and emails in public fields", () => {
    const phone = validateItemDraft({ ...valid, description: "Call 98765 43210" }, "2026-12-05");
    const email = validateItemDraft({ ...valid, spot: "mail kabir@school.in" }, "2026-12-05");
    expect(phone.ok ? null : phone.errors.description).toMatch(/private messages/);
    expect(email.ok ? null : email.errors.spot).toMatch(/private messages/);
  });

  it("rejects unknown categories and future dates", () => {
    const result = validateItemDraft(
      { ...valid, category: "spaceship", happenedOn: "2027-01-01" },
      "2026-12-05",
    );
    expect(result.ok ? null : Object.keys(result.errors).sort()).toEqual(["category", "happenedOn"]);
  });
});

describe("location fields", () => {
  it("requires both an address and an exact spot", () => {
    const result = validateItemDraft({ ...valid, address: "", spot: "" }, "2026-12-05");
    expect(result.ok ? null : Object.keys(result.errors).sort()).toEqual(["address", "spot"]);
  });

  it("accepts an optional map pin and rejects a broken one", () => {
    const pinned = validateItemDraft({ ...valid, lat: "28.5355", lng: "77.241" }, "2026-12-05");
    expect(pinned.ok ? [pinned.value.lat, pinned.value.lng] : null).toEqual([28.5355, 77.241]);
    const broken = validateItemDraft({ ...valid, lat: "123", lng: "" }, "2026-12-05");
    expect(broken.ok ? null : broken.errors.pin).toMatch(/map pin/);
  });
});

describe("containsContactDetails", () => {
  it("ignores ordinary numbers like room numbers and dates", () => {
    expect(containsContactDetails("Room 204, bus 14, 3 Dec")).toBe(false);
  });
});

describe("cleanText", () => {
  it("strips control characters and collapses spaces", () => {
    expect(cleanText("  Blue\u0000   bottle ")).toBe("Blue bottle");
  });
});

describe("sniffImage", () => {
  it("detects images from their bytes, not their name", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("validateDisplayName", () => {
  it("keeps contact details out of public names", () => {
    expect(validateDisplayName("Riya S.")).toBe("Riya S.");
    expect(validateDisplayName("call 9876543210")).toEqual({ error: expect.stringMatching(/private messages/) });
    expect(validateDisplayName("R")).toEqual({ error: expect.any(String) });
  });
});

describe("itemInputFrom", () => {
  it("reads every field the post form sends, including address, spot and pin", () => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ ...valid, lat: "28.5355", lng: "77.241" })) form.set(key, value);
    const result = validateItemDraft(itemInputFrom(form), "2026-12-05");
    expect(result.ok ? result.value : result.errors).toMatchObject({
      address: "Greenwood School, Sector 21, New Delhi",
      spot: "Library",
      lat: 28.5355,
      lng: 77.241,
    });
  });
});
