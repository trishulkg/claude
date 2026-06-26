import type { Word } from "./pipeline/types";

export function formatSrtTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;
  const pad = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(millis, 3)}`;
}

export function chunkWords(words: Word[], maxPerLine = 4): Word[][] {
  const lines: Word[][] = [];
  for (let i = 0; i < words.length; i += maxPerLine) {
    lines.push(words.slice(i, i + maxPerLine));
  }
  return lines;
}

export function buildSrt(words: Word[], maxPerLine = 4): string {
  const lines = chunkWords(words, maxPerLine);
  return lines
    .map((line, idx) => {
      const start = formatSrtTime(line[0].start);
      const end = formatSrtTime(line[line.length - 1].end);
      const text = line.map((w) => w.text).join(" ");
      return `${idx + 1}\n${start} --> ${end}\n${text}\n`;
    })
    .join("\n");
}
