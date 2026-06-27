# AI Carousel Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single locally-run TypeScript app that turns a hashtag or a script into a 10–15 s vertical Carousel (Indian-male voiceover, random background, burned-in captions) and lets the user download it.

**Architecture:** One Node + Express process on a single port serves the React UI (Vite middleware in dev, static `dist/` in prod), the `/api/generate` SSE endpoint, and the generated `/output` files. The generation pipeline is a sequence of small, independently-testable modules; pure logic (validation, caption/SRT building, ffmpeg arg building, alignment parsing, Apify mapping, prompt building) is unit-tested, and the thin external-service adapters (Anthropic, ElevenLabs, Apify, Pexels, ffmpeg CLI) are wired through a `PipelineDeps` interface so the orchestrator is testable with fakes.

**Tech Stack:** TypeScript (ESM), Node 20+, Express, Vite + React 18, Vitest, `ffmpeg`/`ffprobe` (local CLI), SDKs/APIs: `@anthropic-ai/sdk` (Claude), ElevenLabs REST, `apify-client`, Pexels REST.

## Global Constraints

- All app code lives under `ai/`. All commands below are run from `ai/` unless stated otherwise.
- Git: work on the existing `ai-carousel-generator` branch in this checkout. **No worktrees, no `./w/`.** Never commit to `master`. No `Co-Authored-By` trailer. Branch names use hyphens.
- ESM throughout (`"type": "module"`); import sibling modules extensionless (e.g. `./config`) — `tsx`/Vitest/Vite resolve `.ts`.
- Claude model: `claude-opus-4-8` via the official `@anthropic-ai/sdk`. Script calls are small; non-streaming with `max_tokens: 1000` is fine.
- Output format: 1080×1920 `.mp4`, voiceover-only (background audio muted), burned-in captions on by default.
- Single port (default `5174`); one process for UI + API. Tests: `npx vitest run <file>`.

---

### Task 1: Scaffold the single-port app

**Files:**
- Create: `ai/package.json`, `ai/tsconfig.json`, `ai/vite.config.ts`, `ai/index.html`, `ai/.gitignore`, `ai/.env.example`
- Create: `ai/src/client/main.tsx`, `ai/src/client/App.tsx`
- Create: `ai/src/server/index.ts`, `ai/src/server/config.ts`
- Create: `ai/assets/backgrounds/.gitkeep`

**Interfaces:**
- Produces: `config` object (from `config.ts`) with `port`, `outputDir`, `backgroundsDir`, `anthropicApiKey`, `anthropicModel`, `apifyToken`, `elevenLabsApiKey`, `elevenLabsVoiceId`, `pexelsApiKey`, `pexelsQuery`.
- Produces: a running Express server serving `/api/health`, `/output/*`, and the React SPA on one port.

- [ ] **Step 1: Create `ai/package.json`**

```json
{
  "name": "ai-carousel-generator",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server/index.ts",
    "build": "vite build",
    "start": "cross-env NODE_ENV=production tsx src/server/index.ts",
    "test": "vitest run"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.40.0",
    "apify-client": "^2.11.0",
    "dotenv": "^16.4.0",
    "express": "^4.19.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.0",
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.0",
    "cross-env": "^7.0.3",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "tsx": "^4.16.0",
    "typescript": "^5.5.0",
    "vite": "^5.4.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create `ai/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "types": ["node"],
    "noEmit": true
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Step 3: Create `ai/vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist" },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
```

- [ ] **Step 4: Create `ai/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AI Carousel Generator</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/client/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 5: Create `ai/.gitignore`**

```gitignore
node_modules
dist
output
.env
assets/backgrounds/*
!assets/backgrounds/.gitkeep
```

- [ ] **Step 6: Create `ai/.env.example`**

```dotenv
# Required
ANTHROPIC_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=

# Hashtag mode only
APIFY_TOKEN=

# Optional (auto-fetch backgrounds; skip if you only use assets/backgrounds/)
PEXELS_API_KEY=
PEXELS_QUERY=satisfying

# Optional overrides
PORT=5174
ANTHROPIC_MODEL=claude-opus-4-8
```

- [ ] **Step 7: Create `ai/assets/backgrounds/.gitkeep`** (empty file)

- [ ] **Step 8: Create `ai/src/server/config.ts`**

```ts
import path from "node:path";

export const config = {
  port: Number(process.env.PORT ?? 5174),
  outputDir: path.resolve(process.env.OUTPUT_DIR ?? "output"),
  backgroundsDir: path.resolve(process.env.BACKGROUNDS_DIR ?? "assets/backgrounds"),
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8",
  apifyToken: process.env.APIFY_TOKEN ?? "",
  elevenLabsApiKey: process.env.ELEVENLABS_API_KEY ?? "",
  elevenLabsVoiceId: process.env.ELEVENLABS_VOICE_ID ?? "",
  pexelsApiKey: process.env.PEXELS_API_KEY ?? "",
  pexelsQuery: process.env.PEXELS_QUERY ?? "satisfying",
};
```

- [ ] **Step 9: Create `ai/src/client/App.tsx`** (placeholder; real UI in Task 11)

```tsx
export default function App() {
  return <h1>AI Carousel Generator</h1>;
}
```

- [ ] **Step 10: Create `ai/src/client/main.tsx`**

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- [ ] **Step 11: Create `ai/src/server/index.ts`** (health + static + Vite middleware; pipeline added in Task 10)

```ts
import "dotenv/config";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";

async function main() {
  await fs.mkdir(config.outputDir, { recursive: true });

  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/output", express.static(config.outputDir));

  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    app.use(express.static("dist"));
    app.get("*", (_req, res) => res.sendFile(path.resolve("dist/index.html")));
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  }

  app.listen(config.port, () => console.log(`▶ http://localhost:${config.port}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

- [ ] **Step 12: Install dependencies**

Run (from `ai/`): `npm install`
Expected: completes without errors; `node_modules/` created.

- [ ] **Step 13: Verify the app runs on one port**

Run: `npm run dev` (leave running), then in another shell: `curl -s http://localhost:5174/api/health`
Expected: `{"ok":true}`. Open `http://localhost:5174` in a browser → shows "AI Carousel Generator". Stop the dev server.

- [ ] **Step 14: Commit**

```bash
git add ai
git commit -m "feat: scaffold single-port carousels app (express + vite + react)"
```

---

### Task 2: Shared types + input validation

**Files:**
- Create: `ai/src/server/pipeline/types.ts`
- Create: `ai/src/server/validate.ts`
- Test: `ai/src/server/validate.test.ts`

**Interfaces:**
- Produces (`types.ts`): `Mode`, `GenerateInput`, `Word`, `ScrapedCarousel`, `CarouselResult`, `ProgressStep`, `SseEvent`, `Emit`, `PipelineDeps`.
- Produces (`validate.ts`): `normalizeHashtag(input: string): string`, `validateScript(input: string): string`.

- [ ] **Step 1: Create `ai/src/server/pipeline/types.ts`**

```ts
export type Mode = "hashtag" | "script";

export interface GenerateInput {
  mode: Mode;
  text: string;
}

export interface Word {
  text: string;
  start: number; // seconds
  end: number; // seconds
}

export interface ScrapedCarousel {
  caption: string;
  views: number;
}

export interface CarouselResult {
  id: string;
  url: string;
}

export type ProgressStep =
  | "scraping"
  | "writing-script"
  | "generating-voice"
  | "fetching-background"
  | "rendering"
  | "done";

export type SseEvent =
  | { type: "progress"; step: ProgressStep; label: string }
  | { type: "done"; url: string }
  | { type: "error"; step: string; error: string };

export type Emit = (e: SseEvent) => void;

export interface PipelineDeps {
  scrape(hashtag: string): Promise<ScrapedCarousel[]>;
  generateScript(input: { topic: string; trendContext?: string[] }): Promise<string>;
  synthesizeVoice(script: string, outDir: string): Promise<{ mp3Path: string; words: Word[] }>;
  getBackground(outDir: string): Promise<string>;
  render(input: { id: string; outDir: string; bgPath: string; voicePath: string; words: Word[] }): Promise<CarouselResult>;
}
```

- [ ] **Step 2: Write the failing test `ai/src/server/validate.test.ts`**

```ts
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/server/validate.test.ts`
Expected: FAIL — cannot find module `./validate`.

- [ ] **Step 4: Create `ai/src/server/validate.ts`**

```ts
export function normalizeHashtag(input: string): string {
  const t = input.trim().replace(/^#+/, "").trim();
  if (!t) throw new Error("Hashtag is empty.");
  if (/\s/.test(t)) throw new Error("Hashtag must be a single word (no spaces).");
  return t;
}

export function validateScript(input: string): string {
  const t = input.trim();
  if (!t) throw new Error("Script is empty.");
  if (t.length > 1500) throw new Error("Script is too long (max 1500 characters).");
  return t;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/server/validate.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 6: Commit**

```bash
git add ai/src/server/pipeline/types.ts ai/src/server/validate.ts ai/src/server/validate.test.ts
git commit -m "feat: shared pipeline types and input validation"
```

---

### Task 3: Caption SRT builder

**Files:**
- Create: `ai/src/server/captions.ts`
- Test: `ai/src/server/captions.test.ts`

**Interfaces:**
- Consumes: `Word` from `./pipeline/types`.
- Produces: `formatSrtTime(seconds: number): string`, `chunkWords(words: Word[], maxPerLine?: number): Word[][]`, `buildSrt(words: Word[], maxPerLine?: number): string`.

- [ ] **Step 1: Write the failing test `ai/src/server/captions.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/server/captions.test.ts`
Expected: FAIL — cannot find module `./captions`.

- [ ] **Step 3: Create `ai/src/server/captions.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/server/captions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai/src/server/captions.ts ai/src/server/captions.test.ts
git commit -m "feat: SRT caption builder from word timestamps"
```

---

### Task 4: ffmpeg wrapper + render-arg builder

**Files:**
- Create: `ai/src/server/ffmpeg.ts`
- Test: `ai/src/server/ffmpeg.test.ts`

**Interfaces:**
- Produces: `escapeSubtitlePath(p: string): string`, `buildRenderArgs(a: RenderArgs): string[]`, `runProcess(cmd, args): Promise<string>`, `assertFfmpegAvailable(): Promise<void>`, `probeDurationSec(filePath): Promise<number>`, `runFfmpeg(args): Promise<void>`.
- `RenderArgs = { bgPath: string; voicePath: string; srtPath: string; durationSec: number; outPath: string }`.

- [ ] **Step 1: Write the failing test `ai/src/server/ffmpeg.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { buildRenderArgs, escapeSubtitlePath } from "./ffmpeg";

describe("escapeSubtitlePath", () => {
  it("escapes colons and backslashes for the subtitles filter", () => {
    expect(escapeSubtitlePath("/tmp/a:b")).toBe("/tmp/a\\:b");
  });
});

describe("buildRenderArgs", () => {
  const args = buildRenderArgs({
    bgPath: "bg.mp4",
    voicePath: "voice.mp3",
    srtPath: "captions.srt",
    durationSec: 12.34,
    outPath: "out.mp4",
  });

  it("loops the background and clips to the voice duration", () => {
    expect(args).toContain("-stream_loop");
    const tIdx = args.indexOf("-t");
    expect(args[tIdx + 1]).toBe("12.34");
  });
  it("crops to 1080x1920 and burns subtitles", () => {
    const vf = args[args.indexOf("-vf") + 1];
    expect(vf).toContain("crop=1080:1920");
    expect(vf).toContain("subtitles=");
  });
  it("puts the output path last", () => {
    expect(args[args.length - 1]).toBe("out.mp4");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/server/ffmpeg.test.ts`
Expected: FAIL — cannot find module `./ffmpeg`.

- [ ] **Step 3: Create `ai/src/server/ffmpeg.ts`**

```ts
import { spawn } from "node:child_process";

export interface RenderArgs {
  bgPath: string;
  voicePath: string;
  srtPath: string;
  durationSec: number;
  outPath: string;
}

export function escapeSubtitlePath(p: string): string {
  return p.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

export function buildRenderArgs(a: RenderArgs): string[] {
  const style =
    "FontSize=18,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000," +
    "BorderStyle=1,Outline=3,Shadow=0,Alignment=2,MarginV=160";
  const vf =
    `scale=1080:1920:force_original_aspect_ratio=increase,` +
    `crop=1080:1920,` +
    `subtitles='${escapeSubtitlePath(a.srtPath)}':force_style='${style}'`;
  return [
    "-y",
    "-stream_loop", "-1",
    "-i", a.bgPath,
    "-i", a.voicePath,
    "-t", String(a.durationSec),
    "-vf", vf,
    "-map", "0:v:0",
    "-map", "1:a:0",
    "-r", "30",
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "128k",
    "-shortest",
    a.outPath,
  ];
}

export function runProcess(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args);
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(stdout)
        : reject(new Error(`${cmd} exited ${code}: ${stderr.slice(-500)}`)),
    );
  });
}

export async function assertFfmpegAvailable(): Promise<void> {
  try {
    await runProcess("ffmpeg", ["-version"]);
    await runProcess("ffprobe", ["-version"]);
  } catch {
    throw new Error("ffmpeg/ffprobe not found on PATH. Install it (macOS: `brew install ffmpeg`).");
  }
}

export async function probeDurationSec(filePath: string): Promise<number> {
  const out = await runProcess("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const dur = parseFloat(out.trim());
  if (!Number.isFinite(dur)) throw new Error(`Could not read duration of ${filePath}`);
  return dur;
}

export async function runFfmpeg(args: string[]): Promise<void> {
  await runProcess("ffmpeg", args);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/server/ffmpeg.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai/src/server/ffmpeg.ts ai/src/server/ffmpeg.test.ts
git commit -m "feat: ffmpeg wrapper and render-arg builder"
```

---

### Task 5: Background selection (local + Pexels)

**Files:**
- Create: `ai/src/server/pipeline/background.ts`
- Test: `ai/src/server/pipeline/background.test.ts`

**Interfaces:**
- Produces: `listLocalBackgrounds(dir: string): string[]`, `pickRandom<T>(items: T[], rng?: () => number): T`, `pickPortraitFile(video: PexelsVideo): string | null`, `fetchPexelsBackground(opts): Promise<string>`, `getBackground(opts: { localDir; pexelsApiKey; pexelsQuery; destPath }): Promise<string>`.

- [ ] **Step 1: Write the failing test `ai/src/server/pipeline/background.test.ts`**

```ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listLocalBackgrounds, pickRandom, pickPortraitFile } from "./background";

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "bg-"));
  fs.writeFileSync(path.join(dir, "a.mp4"), "x");
  fs.writeFileSync(path.join(dir, "b.MOV"), "x");
  fs.writeFileSync(path.join(dir, "notes.txt"), "x");
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("listLocalBackgrounds", () => {
  it("returns only video files", () => {
    expect(listLocalBackgrounds(dir).sort()).toEqual(
      [path.join(dir, "a.mp4"), path.join(dir, "b.MOV")].sort(),
    );
  });
  it("returns [] for a missing dir", () => {
    expect(listLocalBackgrounds(path.join(dir, "nope"))).toEqual([]);
  });
});

describe("pickRandom", () => {
  it("uses the injected rng deterministically", () => {
    expect(pickRandom(["a", "b", "c"], () => 0.5)).toBe("b");
  });
  it("throws on empty", () => {
    expect(() => pickRandom([])).toThrow();
  });
});

describe("pickPortraitFile", () => {
  it("returns the tallest portrait mp4 link", () => {
    const link = pickPortraitFile({
      video_files: [
        { link: "land", width: 1920, height: 1080, file_type: "video/mp4" },
        { link: "tall", width: 1080, height: 1920, file_type: "video/mp4" },
      ],
    });
    expect(link).toBe("tall");
  });
  it("returns null when no portrait mp4", () => {
    expect(pickPortraitFile({ video_files: [{ link: "x", width: 1920, height: 1080, file_type: "video/mp4" }] })).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/server/pipeline/background.test.ts`
Expected: FAIL — cannot find module `./background`.

- [ ] **Step 3: Create `ai/src/server/pipeline/background.ts`**

```ts
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

const VIDEO_EXT = new Set([".mp4", ".mov", ".webm", ".mkv"]);

export function listLocalBackgrounds(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => VIDEO_EXT.has(path.extname(f).toLowerCase()))
    .map((f) => path.join(dir, f));
}

export function pickRandom<T>(items: T[], rng: () => number = Math.random): T {
  if (items.length === 0) throw new Error("pickRandom: empty array");
  return items[Math.floor(rng() * items.length)];
}

export interface PexelsVideoFile {
  link: string;
  width: number;
  height: number;
  file_type: string;
}
export interface PexelsVideo {
  video_files: PexelsVideoFile[];
}
interface PexelsResponse {
  videos: PexelsVideo[];
}

export function pickPortraitFile(video: PexelsVideo): string | null {
  const portrait = video.video_files
    .filter((f) => f.file_type === "video/mp4" && f.height > f.width)
    .sort((a, b) => b.height - a.height);
  return portrait[0]?.link ?? null;
}

export async function fetchPexelsBackground(opts: {
  apiKey: string;
  query: string;
  destPath: string;
  rng?: () => number;
}): Promise<string> {
  const { apiKey, query, destPath, rng = Math.random } = opts;
  const res = await fetch(
    `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=portrait&per_page=20`,
    { headers: { Authorization: apiKey } },
  );
  if (!res.ok) throw new Error(`Pexels API error ${res.status}`);
  const data = (await res.json()) as PexelsResponse;
  const candidates = data.videos.map(pickPortraitFile).filter((l): l is string => !!l);
  if (candidates.length === 0) throw new Error(`Pexels returned no portrait videos for "${query}".`);
  const link = pickRandom(candidates, rng);
  const fileRes = await fetch(link);
  if (!fileRes.ok) throw new Error(`Failed to download background (${fileRes.status}).`);
  await fsp.writeFile(destPath, Buffer.from(await fileRes.arrayBuffer()));
  return destPath;
}

export async function getBackground(opts: {
  localDir: string;
  pexelsApiKey: string;
  pexelsQuery: string;
  destPath: string;
}): Promise<string> {
  const local = listLocalBackgrounds(opts.localDir);
  if (local.length > 0) return pickRandom(local);
  if (!opts.pexelsApiKey) {
    throw new Error(
      "No local backgrounds found and PEXELS_API_KEY is not set. Add a clip to assets/backgrounds/ or set PEXELS_API_KEY.",
    );
  }
  return fetchPexelsBackground({
    apiKey: opts.pexelsApiKey,
    query: opts.pexelsQuery,
    destPath: opts.destPath,
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/server/pipeline/background.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai/src/server/pipeline/background.ts ai/src/server/pipeline/background.test.ts
git commit -m "feat: background selection (local folder + Pexels API)"
```

---

### Task 6: Script generation (Claude)

**Files:**
- Create: `ai/src/server/pipeline/script.ts`
- Test: `ai/src/server/pipeline/script.test.ts`

**Interfaces:**
- Produces: `ScriptInput = { topic: string; trendContext?: string[] }`, `buildScriptPrompt(input: ScriptInput): { system: string; user: string }`, `generateScript(input: ScriptInput, deps: { apiKey: string; model: string }): Promise<string>`.

- [ ] **Step 1: Write the failing test `ai/src/server/pipeline/script.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { buildScriptPrompt } from "./script";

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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/server/pipeline/script.test.ts`
Expected: FAIL — cannot find module `./script`.

- [ ] **Step 3: Create `ai/src/server/pipeline/script.ts`**

```ts
import Anthropic from "@anthropic-ai/sdk";

export interface ScriptInput {
  topic: string;
  trendContext?: string[];
}

export function buildScriptPrompt(input: ScriptInput): { system: string; user: string } {
  const system =
    "You are a scriptwriter for short-form Instagram Reels. " +
    "Write a single spoken voiceover script of 35-45 words that fits in 10-15 seconds. " +
    "Audience: Indian men. Tone: punchy and engaging; a Hindi/Hinglish hook is welcome. " +
    "Output ONLY the spoken words as one paragraph. " +
    "No emojis, no hashtags, no stage directions, no scene labels, no surrounding quotes.";
  const trend = input.trendContext?.length
    ? `\n\nTrending captions for this hashtag (for inspiration, do not copy):\n- ${input.trendContext
        .slice(0, 10)
        .join("\n- ")}`
    : "";
  const user = `Write the Reel voiceover script about: ${input.topic}.${trend}`;
  return { system, user };
}

export async function generateScript(
  input: ScriptInput,
  deps: { apiKey: string; model: string },
): Promise<string> {
  if (!deps.apiKey) throw new Error("ANTHROPIC_API_KEY is not set.");
  const { system, user } = buildScriptPrompt(input);
  const client = new Anthropic({ apiKey: deps.apiKey });
  const res = await client.messages.create({
    model: deps.model,
    max_tokens: 1000,
    system,
    messages: [{ role: "user", content: user }],
  });
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  if (!text) throw new Error("Claude returned an empty script.");
  return text;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/server/pipeline/script.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai/src/server/pipeline/script.ts ai/src/server/pipeline/script.test.ts
git commit -m "feat: Claude script generation for Indian-male audience"
```

---

### Task 7: Text-to-speech (ElevenLabs)

**Files:**
- Create: `ai/src/server/pipeline/tts.ts`
- Test: `ai/src/server/pipeline/tts.test.ts`

**Interfaces:**
- Consumes: `Word` from `../pipeline/types` (i.e. `./types`).
- Produces: `Alignment` interface, `alignmentToWords(a: Alignment): Word[]`, `synthesizeVoice(script, deps: { apiKey; voiceId; mp3Path }): Promise<{ mp3Path: string; words: Word[] }>`.

- [ ] **Step 1: Write the failing test `ai/src/server/pipeline/tts.test.ts`**

```ts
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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/server/pipeline/tts.test.ts`
Expected: FAIL — cannot find module `./tts`.

- [ ] **Step 3: Create `ai/src/server/pipeline/tts.ts`**

```ts
import fsp from "node:fs/promises";
import type { Word } from "./types";

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export function alignmentToWords(a: Alignment): Word[] {
  const words: Word[] = [];
  let cur = "";
  let start = 0;
  let end = 0;
  let active = false;
  const flush = () => {
    if (cur.trim()) words.push({ text: cur, start, end });
    cur = "";
    active = false;
  };
  for (let i = 0; i < a.characters.length; i++) {
    const ch = a.characters[i];
    if (/\s/.test(ch)) {
      flush();
      continue;
    }
    if (!active) {
      start = a.character_start_times_seconds[i];
      active = true;
    }
    cur += ch;
    end = a.character_end_times_seconds[i];
  }
  flush();
  return words;
}

interface ElevenResponse {
  audio_base64: string;
  alignment: Alignment;
}

export async function synthesizeVoice(
  script: string,
  deps: { apiKey: string; voiceId: string; mp3Path: string },
): Promise<{ mp3Path: string; words: Word[] }> {
  if (!deps.apiKey) throw new Error("ELEVENLABS_API_KEY is not set.");
  if (!deps.voiceId) throw new Error("ELEVENLABS_VOICE_ID is not set.");
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${deps.voiceId}/with-timestamps`,
    {
      method: "POST",
      headers: { "xi-api-key": deps.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text: script, model_id: "eleven_multilingual_v2" }),
    },
  );
  if (!res.ok) {
    throw new Error(`ElevenLabs API error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  const data = (await res.json()) as ElevenResponse;
  await fsp.writeFile(deps.mp3Path, Buffer.from(data.audio_base64, "base64"));
  return { mp3Path: deps.mp3Path, words: alignmentToWords(data.alignment) };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/server/pipeline/tts.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai/src/server/pipeline/tts.ts ai/src/server/pipeline/tts.test.ts
git commit -m "feat: ElevenLabs TTS with word-timestamp parsing"
```

---

### Task 8: Instagram hashtag scrape (Apify)

**Files:**
- Create: `ai/src/server/pipeline/scrape.ts`
- Test: `ai/src/server/pipeline/scrape.test.ts`

**Interfaces:**
- Consumes: `ScrapedCarousel` from `./types`.
- Produces: `mapItems(items: unknown[]): ScrapedCarousel[]`, `scrapeHashtag(hashtag: string, deps: { token: string; resultsLimit?: number }): Promise<ScrapedCarousel[]>`.

- [ ] **Step 1: Write the failing test `ai/src/server/pipeline/scrape.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import { mapItems } from "./scrape";

describe("mapItems", () => {
  it("maps caption and view count, dropping caption-less items", () => {
    const out = mapItems([
      { caption: "first", videoPlayCount: 500 },
      { caption: "second", videoViewCount: 200 },
      { caption: "   ", videoPlayCount: 999 },
      { videoPlayCount: 10 },
    ]);
    expect(out).toEqual([
      { caption: "first", views: 500 },
      { caption: "second", views: 200 },
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/server/pipeline/scrape.test.ts`
Expected: FAIL — cannot find module `./scrape`.

- [ ] **Step 3: Create `ai/src/server/pipeline/scrape.ts`**

```ts
import { ApifyClient } from "apify-client";
import type { ScrapedCarousel } from "./types";

export function mapItems(items: unknown[]): ScrapedCarousel[] {
  return (items as Array<Record<string, unknown>>)
    .map((it) => ({
      caption: String(it?.caption ?? "").trim(),
      views: Number(it?.videoPlayCount ?? it?.videoViewCount ?? it?.likesCount ?? 0),
    }))
    .filter((r) => r.caption.length > 0);
}

export async function scrapeHashtag(
  hashtag: string,
  deps: { token: string; resultsLimit?: number },
): Promise<ScrapedCarousel[]> {
  if (!deps.token) throw new Error("APIFY_TOKEN is not set (required for hashtag mode).");
  const client = new ApifyClient({ token: deps.token });
  const run = await client.actor("apify/instagram-hashtag-scraper").call({
    hashtags: [hashtag],
    resultsLimit: deps.resultsLimit ?? 10,
  });
  const { items } = await client.dataset(run.defaultDatasetId).listItems();
  const carousels = mapItems(items);
  if (carousels.length === 0) throw new Error(`No carousels found for #${hashtag}.`);
  return carousels;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/server/pipeline/scrape.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai/src/server/pipeline/scrape.ts ai/src/server/pipeline/scrape.test.ts
git commit -m "feat: Apify Instagram hashtag scraper adapter"
```

---

### Task 9: Render glue + pipeline orchestrator

**Files:**
- Create: `ai/src/server/pipeline/render.ts`
- Create: `ai/src/server/pipeline/run.ts`
- Test: `ai/src/server/pipeline/run.test.ts`

**Interfaces:**
- Consumes: `buildSrt` (`../captions`), `buildRenderArgs`/`probeDurationSec`/`runFfmpeg` (`../ffmpeg`), `normalizeHashtag`/`validateScript` (`../validate`), `PipelineDeps`/`GenerateInput`/`Emit`/`CarouselResult`/`Word` (`./types`).
- Produces (`render.ts`): `renderCarousel(input: { id; outDir; bgPath; voicePath; words }): Promise<CarouselResult>`.
- Produces (`run.ts`): `generateCarousel(input: GenerateInput, deps: PipelineDeps, emit: Emit, outputDir: string): Promise<CarouselResult>`.

- [ ] **Step 1: Create `ai/src/server/pipeline/render.ts`**

```ts
import fsp from "node:fs/promises";
import path from "node:path";
import { buildSrt } from "../captions";
import { buildRenderArgs, probeDurationSec, runFfmpeg } from "../ffmpeg";
import type { CarouselResult, Word } from "./types";

export async function renderCarousel(input: {
  id: string;
  outDir: string;
  bgPath: string;
  voicePath: string;
  words: Word[];
}): Promise<CarouselResult> {
  const srtPath = path.join(input.outDir, "captions.srt");
  await fsp.writeFile(srtPath, buildSrt(input.words), "utf8");
  const durationSec = await probeDurationSec(input.voicePath);
  const outPath = path.join(input.outDir, "carousel.mp4");
  await runFfmpeg(
    buildRenderArgs({ bgPath: input.bgPath, voicePath: input.voicePath, srtPath, durationSec, outPath }),
  );
  return { id: input.id, url: `/output/${input.id}/carousel.mp4` };
}
```

- [ ] **Step 2: Write the failing test `ai/src/server/pipeline/run.test.ts`**

```ts
import { describe, it, expect, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { generateCarousel } from "./run";
import type { PipelineDeps, SseEvent } from "./types";

const outRoot = fs.mkdtempSync(path.join(os.tmpdir(), "carousels-"));
afterAll(() => fs.rmSync(outRoot, { recursive: true, force: true }));

function fakeDeps(calls: string[]): PipelineDeps {
  return {
    async scrape() {
      calls.push("scrape");
      return [{ caption: "trend", views: 1 }];
    },
    async generateScript() {
      calls.push("script");
      return "generated script";
    },
    async synthesizeVoice() {
      calls.push("tts");
      return { mp3Path: "voice.mp3", words: [{ text: "hi", start: 0, end: 1 }] };
    },
    async getBackground() {
      calls.push("bg");
      return "bg.mp4";
    },
    async render({ id }) {
      calls.push("render");
      return { id, url: `/output/${id}/carousel.mp4` };
    },
  };
}

describe("generateCarousel", () => {
  it("hashtag mode runs all steps in order and emits done", async () => {
    const calls: string[] = [];
    const events: SseEvent[] = [];
    const result = await generateCarousel({ mode: "hashtag", text: "#fitness" }, fakeDeps(calls), (e) => events.push(e), outRoot);

    expect(calls).toEqual(["scrape", "script", "tts", "bg", "render"]);
    expect(events.map((e) => (e.type === "progress" ? e.step : e.type))).toEqual([
      "scraping",
      "writing-script",
      "generating-voice",
      "fetching-background",
      "rendering",
      "done",
    ]);
    expect(result.url).toContain("/carousel.mp4");
  });

  it("script mode skips scrape and script generation", async () => {
    const calls: string[] = [];
    const events: SseEvent[] = [];
    await generateCarousel({ mode: "script", text: "my own script" }, fakeDeps(calls), (e) => events.push(e), outRoot);

    expect(calls).toEqual(["tts", "bg", "render"]);
    expect(events[0]).toMatchObject({ type: "progress", step: "generating-voice" });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/server/pipeline/run.test.ts`
Expected: FAIL — cannot find module `./run`.

- [ ] **Step 4: Create `ai/src/server/pipeline/run.ts`**

```ts
import crypto from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { normalizeHashtag, validateScript } from "../validate";
import type { Emit, GenerateInput, PipelineDeps, CarouselResult } from "./types";

export async function generateCarousel(
  input: GenerateInput,
  deps: PipelineDeps,
  emit: Emit,
  outputDir: string,
): Promise<CarouselResult> {
  const id = crypto.randomUUID();
  const outDir = path.join(outputDir, id);
  await fsp.mkdir(outDir, { recursive: true });

  let script: string;
  if (input.mode === "hashtag") {
    const hashtag = normalizeHashtag(input.text);
    emit({ type: "progress", step: "scraping", label: `Scraping top carousels for #${hashtag}…` });
    const carousels = await deps.scrape(hashtag);
    emit({ type: "progress", step: "writing-script", label: "Writing the script with Claude…" });
    script = await deps.generateScript({ topic: hashtag, trendContext: carousels.map((r) => r.caption) });
  } else {
    script = validateScript(input.text);
  }

  emit({ type: "progress", step: "generating-voice", label: "Generating the Indian voiceover…" });
  const { mp3Path, words } = await deps.synthesizeVoice(script, outDir);

  emit({ type: "progress", step: "fetching-background", label: "Fetching a background clip…" });
  const bgPath = await deps.getBackground(outDir);

  emit({ type: "progress", step: "rendering", label: "Rendering the video…" });
  const result = await deps.render({ id, outDir, bgPath, voicePath: mp3Path, words });

  emit({ type: "done", url: result.url });
  return result;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/server/pipeline/run.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 6: Run the full test suite**

Run: `npm test`
Expected: all tests across the suite PASS.

- [ ] **Step 7: Commit**

```bash
git add ai/src/server/pipeline/render.ts ai/src/server/pipeline/run.ts ai/src/server/pipeline/run.test.ts
git commit -m "feat: render glue and pipeline orchestrator"
```

---

### Task 10: Wire the pipeline into the server (real deps + SSE endpoint)

**Files:**
- Create: `ai/src/server/deps.ts`
- Modify: `ai/src/server/index.ts`

**Interfaces:**
- Consumes: all pipeline modules + `config` + `assertFfmpegAvailable`.
- Produces (`deps.ts`): `buildDeps(): PipelineDeps`.
- Produces: `POST /api/generate` streaming `text/event-stream` of `SseEvent`s.

- [ ] **Step 1: Create `ai/src/server/deps.ts`**

```ts
import path from "node:path";
import { config } from "./config";
import { scrapeHashtag } from "./pipeline/scrape";
import { generateScript } from "./pipeline/script";
import { synthesizeVoice } from "./pipeline/tts";
import { getBackground } from "./pipeline/background";
import { renderCarousel } from "./pipeline/render";
import type { PipelineDeps } from "./pipeline/types";

export function buildDeps(): PipelineDeps {
  return {
    scrape: (hashtag) => scrapeHashtag(hashtag, { token: config.apifyToken }),
    generateScript: (input) =>
      generateScript(input, { apiKey: config.anthropicApiKey, model: config.anthropicModel }),
    synthesizeVoice: (script, outDir) =>
      synthesizeVoice(script, {
        apiKey: config.elevenLabsApiKey,
        voiceId: config.elevenLabsVoiceId,
        mp3Path: path.join(outDir, "voice.mp3"),
      }),
    getBackground: (outDir) =>
      getBackground({
        localDir: config.backgroundsDir,
        pexelsApiKey: config.pexelsApiKey,
        pexelsQuery: config.pexelsQuery,
        destPath: path.join(outDir, "bg.mp4"),
      }),
    render: (input) => renderCarousel(input),
  };
}
```

- [ ] **Step 2: Replace `ai/src/server/index.ts` with the full server**

```ts
import "dotenv/config";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { assertFfmpegAvailable } from "./ffmpeg";
import { buildDeps } from "./deps";
import { generateCarousel } from "./pipeline/run";
import type { GenerateInput, SseEvent } from "./pipeline/types";

async function main() {
  await assertFfmpegAvailable();
  await fs.mkdir(config.outputDir, { recursive: true });

  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/generate", async (req, res) => {
    const body = req.body as Partial<GenerateInput>;
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    const emit = (e: SseEvent) => res.write(`data: ${JSON.stringify(e)}\n\n`);
    try {
      if (body.mode !== "hashtag" && body.mode !== "script") throw new Error("Invalid mode.");
      if (typeof body.text !== "string") throw new Error("Missing text.");
      await generateCarousel({ mode: body.mode, text: body.text }, buildDeps(), emit, config.outputDir);
    } catch (err) {
      emit({ type: "error", step: "pipeline", error: err instanceof Error ? err.message : String(err) });
    } finally {
      res.end();
    }
  });

  app.use("/output", express.static(config.outputDir));

  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    app.use(express.static("dist"));
    app.get("*", (_req, res) => res.sendFile(path.resolve("dist/index.html")));
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  }

  app.listen(config.port, () => console.log(`▶ http://localhost:${config.port}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

- [ ] **Step 3: Smoke-test the SSE endpoint with a validation error (no API keys needed)**

Create `ai/.env` with at least a dummy `ELEVENLABS_VOICE_ID=test` so startup config loads, then run `npm run dev`. In another shell:

Run: `curl -s -X POST http://localhost:5174/api/generate -H 'Content-Type: application/json' -d '{"mode":"bogus","text":""}'`
Expected: a line `data: {"type":"error","step":"pipeline","error":"Invalid mode."}`. Stop the dev server.

(If `ffmpeg` is not installed, startup fails with the install message — that's the expected guardrail; install ffmpeg and retry.)

- [ ] **Step 4: Commit**

```bash
git add ai/src/server/deps.ts ai/src/server/index.ts
git commit -m "feat: wire pipeline into server with SSE /api/generate"
```

---

### Task 11: React UI

**Files:**
- Modify: `ai/src/client/App.tsx`

**Interfaces:**
- Consumes: `POST /api/generate` SSE stream (`{type:"progress"|"done"|"error", ...}`).

- [ ] **Step 1: Replace `ai/src/client/App.tsx` with the full UI**

```tsx
import { useState } from "react";

type Mode = "hashtag" | "script";
interface Line {
  step: string;
  label: string;
}

export default function App() {
  const [mode, setMode] = useState<Mode>("hashtag");
  const [text, setText] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function generate() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setLines([]);
    setError(null);
    setVideoUrl(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, text }),
      });
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() ?? "";
        for (const part of parts) {
          const dataLine = part.split("\n").find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          const evt = JSON.parse(dataLine.slice(6));
          if (evt.type === "progress") setLines((p) => [...p, { step: evt.step, label: evt.label }]);
          else if (evt.type === "done") setVideoUrl(evt.url);
          else if (evt.type === "error") setError(evt.error);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 560, margin: "40px auto", fontFamily: "system-ui", padding: "0 16px" }}>
      <h1>AI Carousel Generator</h1>

      <div style={{ display: "flex", gap: 16, margin: "16px 0" }}>
        <label>
          <input type="radio" checked={mode === "hashtag"} onChange={() => setMode("hashtag")} /> Hashtag
        </label>
        <label>
          <input type="radio" checked={mode === "script"} onChange={() => setMode("script")} /> Script
        </label>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={mode === "hashtag" ? "#fitness" : "Paste your 35–45 word script…"}
        rows={mode === "hashtag" ? 1 : 5}
        style={{ width: "100%", padding: 8, fontSize: 16, boxSizing: "border-box" }}
      />

      <button onClick={generate} disabled={busy} style={{ marginTop: 12, padding: "10px 20px", fontSize: 16 }}>
        {busy ? "Generating…" : "Generate"}
      </button>

      {lines.length > 0 && (
        <ul style={{ marginTop: 16 }}>
          {lines.map((l, i) => (
            <li key={i}>{l.label}</li>
          ))}
        </ul>
      )}

      {error && <p style={{ color: "crimson", marginTop: 16 }}>⚠ {error}</p>}

      {videoUrl && (
        <div style={{ marginTop: 24 }}>
          <video src={videoUrl} controls style={{ width: "100%", borderRadius: 8 }} />
          <a href={videoUrl} download style={{ display: "inline-block", marginTop: 12 }}>
            ⬇ Download video
          </a>
        </div>
      )}
    </main>
  );
}
```

- [ ] **Step 2: Manual verification (script mode end-to-end)**

With real `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` in `ai/.env` and either a clip in `assets/backgrounds/` or `PEXELS_API_KEY` set: run `npm run dev`, open `http://localhost:5174`, choose **Script**, paste a short script, click Generate.
Expected: progress lines appear, then a video preview + working Download link. Stop the dev server.

- [ ] **Step 3: Commit**

```bash
git add ai/src/client/App.tsx
git commit -m "feat: carousels generator UI with live SSE progress and download"
```

---

### Task 12: README

**Files:**
- Create: `ai/README.md`

- [ ] **Step 1: Create `ai/README.md`**

````markdown
# AI Carousel Generator

Turn a hashtag or a script into a 10–15 s vertical Carousel: Indian-male voiceover,
random background, burned-in captions. Runs locally as a single app.

## Prerequisites

- Node 20+
- `ffmpeg` (with `ffprobe`): `brew install ffmpeg` (macOS)

## Setup

```bash
cd ai
npm install
cp .env.example .env   # then fill in the keys below
```

Keys (`.env`):

| Key | Required | Where |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | console.anthropic.com |
| `ELEVENLABS_API_KEY` | yes | elevenlabs.io |
| `ELEVENLABS_VOICE_ID` | yes | an Indian-male voice id from your ElevenLabs voices |
| `APIFY_TOKEN` | hashtag mode | console.apify.com (actor: `apify/instagram-hashtag-scraper`) |
| `PEXELS_API_KEY` | optional | pexels.com/api — auto-fetches backgrounds |

Backgrounds: either set `PEXELS_API_KEY`, or drop one or more vertical clips
into `assets/backgrounds/` (local clips take priority).

## Run

```bash
npm run dev      # http://localhost:5174  (UI + API on one port)
```

Pick **Hashtag** or **Script**, enter text, click Generate, then download the result.

## Test

```bash
npm test
```

## Production

```bash
npm run build    # builds the UI into dist/
npm start
```
````

- [ ] **Step 2: Commit**

```bash
git add ai/README.md
git commit -m "docs: add ai carousels generator README"
```

---

## Self-Review

**Spec coverage:**
- Two modes (hashtag/script) → Task 2 (validation), Task 9 (orchestrator branch), Task 11 (UI). ✓
- Apify scrape top ~10 carousels → Task 8. ✓
- Claude script for Indian-male audience → Task 6. ✓
- ElevenLabs Indian voice + timestamps → Task 7. ✓
- Pexels + local-folder backgrounds (local priority) → Task 5. ✓
- ffmpeg crop 1080×1920 + burned captions + voiceover, bg muted → Tasks 3, 4, 9 (render). ✓
- Single TypeScript app, one port, Vite middleware dev / static prod → Task 1, Task 10. ✓
- SSE step progress → Task 9 (emit), Task 10 (endpoint), Task 11 (client parse). ✓
- ffmpeg startup preflight + per-step error surfacing → Task 4 (`assertFfmpegAvailable`), Task 10 (try/catch → error event). ✓
- Input validation (strip #, length cap) → Task 2. ✓
- Folder layout + `.env.example` + README → Tasks 1, 12. ✓
- Anthropic via official SDK, `claude-opus-4-8` → Task 6. ✓

**Placeholder scan:** No TBD/TODO; every code step contains full code; commands have expected outputs. ✓

**Type consistency:** `PipelineDeps` method names (`scrape`, `generateScript`, `synthesizeVoice`, `getBackground`, `render`) match `deps.ts` (Task 10) and `run.test.ts` fakes (Task 9). `Word`/`ScrapedCarousel`/`CarouselResult`/`SseEvent` defined once in `types.ts` (Task 2) and imported everywhere. `buildRenderArgs`/`probeDurationSec`/`runFfmpeg` consumed by `render.ts` match `ffmpeg.ts` (Task 4). `buildSrt` consumed by `render.ts` matches `captions.ts` (Task 3). ✓

**Note on tests:** External-service calls (Anthropic, ElevenLabs, Apify, Pexels, ffmpeg) are verified manually (Tasks 10–11 smoke/manual steps); all pure logic is unit-tested. This is intentional — mocking these SDKs end-to-end would test the mocks, not the integration.
