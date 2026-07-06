# AI Carousel Generator

Turn a hashtag, a script, or a random dark joke pulled from Reddit into a 10–15 s
vertical carousel: Indian-male voiceover, random background, burned-in captions.
Runs locally as a single app.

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
| `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` | reddit mode | reddit.com/prefs/apps — create a "script" app |
| `PEXELS_API_KEY` | optional | pexels.com/api — auto-fetches backgrounds |

Reddit mode picks a random top-upvoted post (last 6h) from a curated list of
dark-joke subreddits (override with `DARK_JOKE_SUBREDDITS`, comma-separated).

Backgrounds: either set `PEXELS_API_KEY`, or drop one or more vertical clips
into `assets/backgrounds/` (local clips take priority).

## Run

```bash
npm run dev      # http://localhost:5174  (UI + API on one port)
```

Pick **Hashtag**, **Script**, or **Reddit**, enter text (not needed for Reddit),
click Generate, then download the result.

## Script directives & spelling (Script mode)

Script-mode text is spell-corrected (typos fixed; Hindi/Hinglish left as-is) before voiceover.

Add inline directives in backticks:

- `` `pause 1s` `` / `` `take a pause of 1 sec` `` / `` `wait 500ms` `` → inserts a pause (0.1–3 s) in the voiceover.
- Any other backtick directive is removed from the spoken text.

Directives never appear in the burned captions.

## Test

```bash
npm test
```

## Production

```bash
npm run build    # builds the UI into dist/
npm start
```

## Notes / limitations

- **Captions (burned-in subtitles) need a libass-enabled ffmpeg.** Homebrew's
  regular `ffmpeg` ships without the `subtitles` filter (no libass). The app
  detects this and renders **without** captions (logging a note) rather than
  failing. To enable captions:
  ```bash
  brew install ffmpeg-full   # keg-only; has libass
  ```
  Then point the app at it in `.env`:
  ```dotenv
  FFMPEG_PATH=/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg
  FFPROBE_PATH=/opt/homebrew/opt/ffmpeg-full/bin/ffprobe
  ```
  Captions then burn in automatically. (`FFMPEG_PATH`/`FFPROBE_PATH` default to
  `ffmpeg`/`ffprobe` on `PATH` if unset.) Caption style lives in
  `buildRenderArgs` (`src/server/ffmpeg.ts`) — font size, colour, outline, position.
- **The Indian "Tarun"-style voices are ElevenLabs Voice Library / professional
  voices**, which require a **paid ElevenLabs plan** to use via the API (free keys
  return HTTP 402 for them). On the free tier you can use the premade voices
  (American/British/Australian accents) — `eleven_multilingual_v2` still speaks
  Hindi/Hinglish text, just not in an Indian accent. Set `ELEVENLABS_VOICE_ID`
  to a premade voice id to test for free, or upgrade to use a library voice.
