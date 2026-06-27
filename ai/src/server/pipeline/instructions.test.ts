import { describe, it, expect } from "vitest";
import { parsePauseSeconds, applyInstructions } from "./instructions";

describe("parsePauseSeconds", () => {
  it("parses natural pause phrasing", () => {
    expect(parsePauseSeconds("take a pause of 1 sec")).toBe(1);
  });
  it("parses explicit forms and ms", () => {
    expect(parsePauseSeconds("pause 1.5s")).toBe(1.5);
    expect(parsePauseSeconds("wait 500ms")).toBe(0.5);
  });
  it("clamps to 0.1..3", () => {
    expect(parsePauseSeconds("pause 10s")).toBe(3);
  });
  it("returns null for non-pause directives", () => {
    expect(parsePauseSeconds("speak slowly")).toBeNull();
  });
});

describe("applyInstructions", () => {
  it("converts a pause directive to a break tag and absorbs the trailing comma", () => {
    expect(applyInstructions("Hello. `take a pause of 1 sec`, world")).toBe(
      'Hello. <break time="1s" /> world',
    );
  });
  it("strips non-pause directives", () => {
    expect(applyInstructions("Hello `speak slowly` world")).toBe("Hello world");
  });
  it("leaves plain text untouched", () => {
    expect(applyInstructions("just plain text")).toBe("just plain text");
  });
});
