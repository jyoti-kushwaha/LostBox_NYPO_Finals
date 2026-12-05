import { describe, expect, it } from "vitest";
import { loginHref, safeNext } from "./redirect";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/items/abc?posted=1")).toBe("/items/abc?posted=1");
    expect(safeNext("/post?type=found")).toBe("/post?type=found");
  });

  it("refuses links to other sites", () => {
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext("/\t/evil.example")).toBe("/");
    expect(safeNext(undefined)).toBe("/");
  });
});

describe("loginHref", () => {
  it("round-trips through safeNext", () => {
    const next = new URL(loginHref("/inbox/x1?a=b"), "http://h").searchParams.get("next");
    expect(safeNext(next)).toBe("/inbox/x1?a=b");
  });
});
