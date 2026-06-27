# AI Carousel Generator — Design

**Date:** 2026-06-26
**Branch:** `ai-carousel-generator` (in-repo; no worktree)
**Status:** Approved design, pending implementation plan

## Purpose

A small, locally-run app that turns either a **hashtag** or a **ready-made script**
into a 10–15 second vertical video (Instagram Carousel format), with an **Indian-male**
voiceover over a random video background, and lets the user download the result.

Two entry modes:

1. **Hashtag** — scrape the top ~10 Instagram carousels for that hashtag, feed their
   captions to Claude as trend context, and have Claude write one short script
   targeted at an **Indian male** audience.
2. **Script** — the user supplies the script text directly; it is used as-is.

Both modes converge on the same render pipeline: Indian-voice TTS → random vertical
background → burn captions + mux voiceover with `ffmpeg` → downloadable `.mp4`.

## Non-goals (YAGNI)

- No user accounts, persistence, or history of past videos.
- No background music track (voiceover only; bg audio muted). Easy to add later.
- No scheduling, queueing, or multi-user concurrency — single local user.
- No cloud video-render service (Claude/Anthropic has no video API; `ffmpeg` does it locally).

## Stack

- **Single TypeScript app, single port.** One Node + Express process serves the
  API, the SSE progress stream, the generated files (`/output`), and the React UI.
- **Frontend:** Vite + React SPA. In **dev**, Vite runs in Express **middleware mode**
  (HMR, still one process/port). In **prod** (`npm start`), Express serves the built
  static assets from `dist/`.
- **Video:** local `ffmpeg` (must be on PATH).
- **External services:** Apify (IG scrape), Anthropic (script), ElevenLabs (TTS),
  Pexels (backgrounds) — all via their official SDKs / HTTP APIs.

## Architecture & data flow

```
React SPA (served by Express on one port)
  (1) mode radio: hashtag | script
  (2) textarea for hashtag or script text
  (3) Generate button
  (4) live step progress via SSE
  (5) <video> preview + Download button
        │
        │  POST /api/generate { mode, text }  → responds as an SSE stream
        ▼
Express backend — pipeline runs step by step, emitting SSE progress events:
        │
  mode=hashtag → scrape.ts (Apify) → script.ts (Claude)
  mode=script  ───────────────────────────────┐
                                               ▼
  tts.ts (ElevenLabs → voice.mp3 + word/char timestamps)
  background.ts (Pexels API random vertical clip │ or local assets/backgrounds/)
  render.ts (ffmpeg: crop→1080x1920, burn captions, mute bg, mux voice → output/<id>.mp4)
                                               ▼
  SSE: { step: "done", url: "/output/<id>.mp4" }
```

The full run takes ~20–60 s, so progress is streamed over SSE rather than a single
blocking response. Steps: `scraping → writing-script → generating-voice →
fetching-background → rendering → done` (the `scraping`/`writing-script` steps are
skipped in script mode).

## Components

Each module has one clear responsibility, a typed input/output, and one external
dependency. They can be tested independently with a fake input.

| Module | Responsibility | Input → Output | Depends on |
|---|---|---|---|
| `pipeline/scrape.ts` | Fetch top ~10 IG carousels for a hashtag | `hashtag: string` → `{ caption, views }[]` | `APIFY_TOKEN` |
| `pipeline/script.ts` | Write one 10–15 s script for an Indian-male audience | `{ topic, trendContext? }` → `script: string` | `ANTHROPIC_API_KEY` |
| `pipeline/tts.ts` | Indian-male voiceover + timestamps | `script: string` → `{ mp3Path, words: {text,start,end}[] }` | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` |
| `pipeline/background.ts` | A random vertical background clip | `void` → `mp4Path` | `PEXELS_API_KEY` (optional) + local folder |
| `pipeline/render.ts` | Compose the final carousel | `{ bg, voice, words }` → `output/<id>.mp4` | local `ffmpeg` |
| `ffmpeg.ts` | Thin wrapper around `ffmpeg`/`ffprobe` CLI | — | local `ffmpeg` |
| `server/index.ts` | Express: `/api/generate` (SSE), `/output`, Vite middleware (dev) / static (prod) | — | the above |

### Script generation details (`script.ts`)

- Official `anthropic` SDK, model `claude-opus-4-8` (a 10–15 s script is tiny —
  well under a cent per call).
- System prompt pins: audience = **Indian male**; tone = punchy, Hinglish/Hindi hook
  acceptable; length ≈ 35–45 spoken words (fits 10–15 s); single spoken paragraph,
  no stage directions or emojis (it goes straight to TTS).
- Hashtag mode passes the scraped captions as `trendContext` so the script rides the
  current trend; script mode does not invoke this module at all.

### Captions (`tts.ts` + `render.ts`)

- ElevenLabs returns character/word timestamps with the audio. We build an SRT from
  those timestamps so captions are time-accurate, then `ffmpeg` burns them in.
- Captions are **on by default** (standard for carousels, lifts retention).

### Background selection (`background.ts`)

- Primary: Pexels Videos API — fetch a random vertical clip by keyword
  (e.g. "satisfying", "nature", "city"). Free API key.
- Fallback / override: if `assets/backgrounds/` contains clips, pick one at random
  from there instead (fully offline, user-curated — e.g. no-copyright Minecraft
  parkour grabbed once with `yt-dlp`).
- `render.ts` trims the chosen clip to the voiceover length and scale/crops it to
  1080×1920.

## Folder layout (inside the worktree)

```
ai/
├── README.md             # setup: install ffmpeg, get keys, run
├── .env.example          # ANTHROPIC_API_KEY, APIFY_TOKEN, ELEVENLABS_API_KEY,
│                         # ELEVENLABS_VOICE_ID, PEXELS_API_KEY
├── package.json          # npm run dev (one process), build, start
├── tsconfig.json
├── vite.config.ts
├── index.html            # Vite entry for the React app
├── src/
│   ├── client/           # React SPA: main.tsx, App.tsx, components
│   └── server/
│       ├── index.ts      # Express + Vite middleware (dev) / static dist (prod)
│       ├── ffmpeg.ts
│       └── pipeline/{scrape,script,tts,background,render}.ts
├── output/               # generated .mp4 (gitignored)
└── assets/backgrounds/   # optional local clips (gitignored except .gitkeep)
```

## Configuration (`.env`)

| Key | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | Claude script generation |
| `APIFY_TOKEN` | hashtag mode only | Instagram Hashtag Scraper |
| `ELEVENLABS_API_KEY` | yes | TTS voiceover |
| `ELEVENLABS_VOICE_ID` | yes | The chosen Indian-male voice |
| `PEXELS_API_KEY` | optional | Auto-fetch backgrounds (skip if using only local clips) |

## Error handling & guardrails

- **Startup:** verify `ffmpeg` and `ffprobe` are on PATH; otherwise exit with a clear
  "install ffmpeg (`brew install ffmpeg`)" message.
- **Per-step:** each pipeline step is wrapped; on failure the SSE stream emits
  `{ step, error }` naming the failing step and human-readable cause (missing key,
  Apify quota/empty result, no background found, ffmpeg non-zero exit). No silent
  failures, no partial "success".
- **Background fallback:** if Pexels returns nothing and the local folder is empty,
  the step fails with an actionable message (add a clip or set `PEXELS_API_KEY`).
- **Input validation:** hashtag mode strips a leading `#`; script mode rejects empty
  or absurdly long text (> ~1500 chars) before spending TTS quota.

## Cost (all low / free-tier)

Claude script ≈ fractions of a cent · ElevenLabs free ~10k chars/mo · Apify
pay-per-use (~$0.002/carousel scraped) · Pexels free · ffmpeg free.

## Success criteria

1. `npm run dev` starts one process on one port serving both UI and API.
2. **Script mode:** pasting a script and clicking Generate produces a downloadable
   1080×1920 `.mp4` with an Indian-male voiceover, a random background, and burned-in
   captions, with live step progress shown in the UI.
3. **Hashtag mode:** entering a hashtag scrapes carousels, Claude writes a script, and the
   same video output is produced.
4. Missing `ffmpeg` or any required key produces a clear, actionable error (in the UI
   for per-step failures, at startup for `ffmpeg`).
