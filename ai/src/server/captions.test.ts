import { describe, it, expect } from "vitest";
import { formatAssTime, chunkWords, buildAss } from "./captions";
import type { Word } from "./pipeline/types";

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

describe("formatAssTime", () => {
  it("formats seconds as H:MM:SS.cc", () => {
    expect(formatAssTime(0)).toBe("0:00:00.00");
    expect(formatAssTime(1.5)).toBe("0:00:01.50");
    expect(formatAssTime(3661.25)).toBe("1:01:01.25");
  });
});

describe("buildAss", () => {
  const words: Word[] = [
    { text: "Hello", start: 0, end: 0.5 },
    { text: "world", start: 0.6, end: 1.0 },
  ];

  it("returns empty string for no words", () => {
    expect(buildAss([])).toBe("");
  });

  it("declares a 1080x1920 canvas and an Arial Black default style", () => {
    const ass = buildAss(words);
    expect(ass).toContain("PlayResX: 1080");
    expect(ass).toContain("PlayResY: 1920");
    expect(ass).toContain("Arial Black");
  });

  it("emits one Dialogue event per word", () => {
    const ass = buildAss(words);
    expect(ass.match(/^Dialogue:/gm)).toHaveLength(2);
  });

  it("highlights only the spoken word in red-orange, rest white, all uppercase", () => {
    const ass = buildAss(words);
    expect(ass).toContain("{\\c&H2E4DFF&}HELLO{\\c&HFFFFFF&} WORLD");
    expect(ass).toContain("HELLO {\\c&H2E4DFF&}WORLD");
  });

  it("extends each word's event to the next word's start so the caption never flickers", () => {
    const ass = buildAss(words);
    // first word: 0 -> 0.6 (next word start), last word: 0.6 -> 1.0 (own end)
    expect(ass).toContain("Dialogue: 0,0:00:00.00,0:00:00.60,");
    expect(ass).toContain("Dialogue: 0,0:00:00.60,0:00:01.00,");
  });

  it("strips stray double quotes from caption text", () => {
    const quoted: Word[] = [
      { text: '"I', start: 0, end: 0.3 },
      { text: "couldn't", start: 0.3, end: 0.8 },
    ];
    const ass = buildAss(quoted);
    expect(ass).not.toContain('"');
    expect(ass).toContain("COULDN'T");
  });

  it("keeps pause-separated chunks as independent captions", () => {
    const gapped: Word[] = [
      { text: "a", start: 0, end: 1 },
      { text: "b", start: 1, end: 2 },
      { text: "c", start: 3, end: 4 }, // 1s gap -> new chunk
    ];
    const ass = buildAss(gapped);
    // c's event shows only its own chunk, and ends at its own end (no bleed into the pause)
    expect(ass).toContain("Dialogue: 0,0:00:03.00,0:00:04.00,");
    const cLine = ass.split("\n").find((l) => l.includes("0:00:03.00"))!;
    expect(cLine).not.toContain("A");
    expect(cLine).not.toContain("B");
  });
});
