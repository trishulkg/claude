# Reddit mode — progress notes

## Code status: done, uncommitted

Reddit mode is fully implemented on branch `access-code-gate` (not yet committed):

- `ai/src/server/pipeline/reddit.ts` — OAuth client-credentials flow, fetches
  top-scored posts from the last 6h across a curated subreddit list
  (`DEFAULT_DARK_JOKE_SUBREDDITS`), pools them, picks one at random, converts
  title+selftext into a spoken script.
- `ai/src/server/pipeline/run.ts`, `types.ts`, `deps.ts` — wired `mode: "reddit"`
  through the existing pipeline (reuses `prepareScript`, same as Script mode).
- `ai/src/server/index.ts` — accepts `mode: "reddit"`, no `text` required.
- `ai/src/client/App.tsx` — third radio button "Reddit" in the UI.
- `ai/.env.example`, `ai/README.md` — documented new env vars.
- Tests: `ai/src/server/pipeline/reddit.test.ts` (14 tests) +
  reddit-mode case in `run.test.ts`. Full suite (77 tests), `tsc --noEmit`,
  and `vite build` all pass.

## Blocked on: Reddit API access approval

To actually run reddit mode we need `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET`
in `ai/.env`. Steps taken so far on reddit.com/prefs/apps:

1. Submitted Reddit's API-access registration form (linked from the
   "register to use the API" notice on the create-app page).
   - Inquiry type selected: "I'm a developer and want to build a Reddit App
     that does not work in the Devvit ecosystem."
   - Purpose/benefit answer submitted: personal, read-only script — no
     posting/commenting/voting, low-volume reads of a small fixed subreddit
     list, used to pick one post to repurpose into a short video. Non-commercial.
2. **Waiting on Reddit's approval of that registration.**
3. Once approved, go back to `reddit.com/prefs/apps/` and actually create the
   app (this step was separately blocked by the reCAPTCHA on the create-app
   form not being completed — need to check the "I'm not a robot" box):
   - name: `ai-carousel-generator` (or similar)
   - app type: **script**
   - redirect uri: `http://localhost:5174`
4. Copy the client ID (short string under the app name) and secret into
   `ai/.env`:
   ```
   REDDIT_CLIENT_ID=...
   REDDIT_CLIENT_SECRET=...
   ```
5. Run `npm run dev` in `ai/`, pick **Reddit** mode in the UI, and generate —
   confirm it actually fetches a joke and renders a video end-to-end.

## Not yet done

- No manual end-to-end test of reddit mode yet (blocked on credentials above).
- Changes are uncommitted — commit once credentials are verified working, or
  sooner if preferred.
