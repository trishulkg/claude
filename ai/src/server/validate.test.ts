import { describe, it, expect } from "vitest";
import { normalizeHashtag, validateScript } from "./validate";

describe("normalizeHashtag", () => {
  it("strips leading # and trims", () => {
    expect(normalizeHashtag("  #fitness  ")).toBe("fitness");
  });
  it("throws on empty", () => {
    expect(() => normalizeHashtag("   #  ")).toThrow();
  });
  it("throws on spaces inside", () => {
    expect(() => normalizeHashtag("two words")).toThrow();
  });
});

describe("validateScript", () => {
  it("returns trimmed script", () => {
    expect(validateScript("  hello world  ")).toBe("hello world");
  });
  it("throws on empty", () => {
    expect(() => validateScript("   ")).toThrow();
  });
  it("throws when too long", () => {
    expect(() => validateScript("x".repeat(1501))).toThrow();
  });
});
