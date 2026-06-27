import { describe, it, expect } from "vitest";
import { alignmentToWords } from "./tts";

describe("alignmentToWords", () => {
  it("groups characters into words split on whitespace", () => {
    // "hi yo"
    const words = alignmentToWords({
      characters: ["h", "i", " ", "y", "o"],
      character_start_times_seconds: [0.0, 0.1, 0.2, 0.3, 0.4],
      character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5],
    });
    expect(words).toEqual([
      { text: "hi", start: 0.0, end: 0.2 },
      { text: "yo", start: 0.3, end: 0.5 },
    ]);
  });
  it("returns [] for empty alignment", () => {
    expect(
      alignmentToWords({ characters: [], character_start_times_seconds: [], character_end_times_seconds: [] }),
    ).toEqual([]);
  });
  it("skips <break> tags so they don't become caption words", () => {
    // "hi <x/> yo" with per-char times; the tag chars must be excluded
    // uses a short fictional tag <x/> to verify tag-agnostic skipping
    const chars = ["h","i"," ","<","x","/",">"," ","y","o"];
    const starts = [0.0,0.1,0.2,0.3,0.3,0.3,0.3,0.4,0.5,0.6];
    const ends   = [0.1,0.2,0.3,0.3,0.3,0.3,0.4,0.5,0.6,0.7];
    expect(alignmentToWords({ characters: chars, character_start_times_seconds: starts, character_end_times_seconds: ends })).toEqual([
      { text: "hi", start: 0.0, end: 0.2 },
      { text: "yo", start: 0.5, end: 0.7 },
    ]);
  });
});
