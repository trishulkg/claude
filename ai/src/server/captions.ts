import type { Word } from "./pipeline/types";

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

export function formatAssTime(seconds: number): string {
  const cs = Math.max(0, Math.round(seconds * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const centis = cs % 100;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${h}:${pad(m)}:${pad(s)}.${pad(centis)}`;
}

const ACCENT = "&H2E4DFF&"; // #FF4D2E in ASS BGR order
const WHITE = "&HFFFFFF&";

const ASS_HEADER = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial Black,72,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0.5,0,1,6,0,2,60,60,420,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

function assCaptionText(text: string): string {
  return text.replace(/["“”]/g, "").toUpperCase();
}

// One Dialogue event per spoken word: the whole chunk is shown with the
// current word in the accent colour. Each event runs until the next word
// starts (so the caption never flickers); the chunk's last word ends at its
// own end so the caption clears during pauses.
export function buildAss(words: Word[], maxPerLine = 4): string {
  if (words.length === 0) return "";
  const events: string[] = [];
  for (const chunk of chunkWords(words, maxPerLine)) {
    for (let i = 0; i < chunk.length; i++) {
      const start = formatAssTime(chunk[i].start);
      const end = formatAssTime(i < chunk.length - 1 ? chunk[i + 1].start : chunk[i].end);
      const text = chunk
        .map((w, j) => {
          const t = assCaptionText(w.text);
          return j === i ? `{\\c${ACCENT}}${t}{\\c${WHITE}}` : t;
        })
        .join(" ");
      events.push(`Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`);
    }
  }
  return ASS_HEADER + events.join("\n") + "\n";
}

