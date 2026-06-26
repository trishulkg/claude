# AI Reels Generator

Turn a hashtag or a script into a 10–15 s vertical Reel: Indian-male voiceover,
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
