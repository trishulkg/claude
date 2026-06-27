import { describe, it, expect } from "vitest";
import { formatSrtTime, chunkWords, buildSrt } from "./captions";
import type { Word } from "./pipeline/types";

describe("formatSrtTime", () => {
  it("formats seconds as HH:MM:SS,mmm", () => {
    expect(formatSrtTime(0)).toBe("00:00:00,000");
    expect(formatSrtTime(1.5)).toBe("00:00:01,500");
    expect(formatSrtTime(3661.25)).toBe("01:01:01,250");
  });
});

describe("chunkWords", () => {
  it("splits into lines of at most maxPerLine", () => {
    const words: Word[] = ["a", "b", "c", "d", "e"].map((t, i) => ({ text: t, start: i, end: i + 1 }));
    expect(chunkWords(words, 2)).toHaveLength(3);
  });
  it("returns [] for empty input", () => {
    expect(chunkWords([], 4)).toEqual([]);
  });
  it("splits on a silent gap (pause) even under maxPerLine", () => {
    const words: Word[] = [
      { text: "a", start: 0, end: 1 },
      { text: "b", start: 1, end: 2 },
      { text: "c", start: 3, end: 4 }, // 1s gap before c
    ];
    expect(chunkWords(words, 4)).toEqual([
      [words[0], words[1]],
      [words[2]],
    ]);
  });
});

describe("buildSrt", () => {
  it("builds numbered cues with line start/end", () => {
    const words: Word[] = [
      { text: "Hello", start: 0, end: 0.5 },
      { text: "world", start: 0.5, end: 1.0 },
    ];
    const srt = buildSrt(words, 4);
    expect(srt).toContain("1\n00:00:00,000 --> 00:00:01,000\nHello world");
  });
  it("returns empty string for no words", () => {
    expect(buildSrt([])).toBe("");
  });
});
