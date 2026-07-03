import { describe, it, expect } from "vitest";
import { buildScriptPrompt, buildBackgroundQueryPrompt, sanitizeBackgroundQuery } from "./script";

describe("buildScriptPrompt", () => {
  it("targets an Indian male audience and the topic", () => {
    const { system, user } = buildScriptPrompt({ topic: "gym motivation" });
    expect(system.toLowerCase()).toContain("indian men");
    expect(system).toContain("35-45 words");
    expect(user).toContain("gym motivation");
  });
  it("includes trend context when provided", () => {
    const { user } = buildScriptPrompt({ topic: "x", trendContext: ["caption one", "caption two"] });
    expect(user).toContain("caption one");
    expect(user).toContain("caption two");
  });
  it("omits trend section when no context", () => {
    const { user } = buildScriptPrompt({ topic: "x" });
    expect(user.toLowerCase()).not.toContain("trending captions");
  });
});

describe("buildBackgroundQueryPrompt", () => {
  it("asks for a short English stock-footage search query for the script", () => {
    const { system, user } = buildBackgroundQueryPrompt("Bhai, protein powder is a scam!");
    expect(system.toLowerCase()).toContain("stock");
    expect(system).toContain("2-4");
    expect(user).toContain("protein powder is a scam");
  });
});

describe("sanitizeBackgroundQuery", () => {
  it("trims, lowercases, and collapses whitespace/newlines", () => {
    expect(sanitizeBackgroundQuery('  Gym\n Workout  India ')).toBe("gym workout india");
  });
  it("strips surrounding quotes and stray punctuation", () => {
    expect(sanitizeBackgroundQuery('"gym workout."')).toBe("gym workout");
  });
  it("clamps to at most 4 words", () => {
    expect(sanitizeBackgroundQuery("one two three four five six")).toBe("one two three four");
  });
  it("returns empty string for empty or whitespace input", () => {
    expect(sanitizeBackgroundQuery("   ")).toBe("");
  });
});
