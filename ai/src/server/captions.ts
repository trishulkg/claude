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

// Start a new caption line every `maxPerLine` words, OR whenever there is a
// silent gap >= `gapThreshold` seconds between consecutive words (e.g. a pause
// directive) — so the caption clears off-screen during the pause.
export function chunkWords(words: Word[], maxPerLine = 4, gapThreshold = 0.4): Word[][] {
  const lines: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    if (cur.length > 0) {
      const gap = w.start - cur[cur.length - 1].end;
      if (cur.length >= maxPerLine || gap >= gapThreshold) {
        lines.push(cur);
        cur = [];
      }
    }
    cur.push(w);
  }
  if (cur.length > 0) lines.push(cur);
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
