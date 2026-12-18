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
  } else if (input.mode === "reddit") {
    emit({ type: "progress", step: "fetching-jokes", label: "Finding a dark joke on Reddit…" });
    const joke = await deps.getRedditJoke();
    const raw = validateScript(joke.text);
    emit({ type: "progress", step: "preparing-script", label: "Fixing spelling & applying instructions…" });
    script = await deps.prepareScript(raw);
  } else {
    const raw = validateScript(input.text);
    emit({ type: "progress", step: "preparing-script", label: "Fixing spelling & applying instructions…" });
    script = await deps.prepareScript(raw);
  }

  emit({ type: "progress", step: "generating-voice", label: "Generating the Indian voiceover…" });
  const { mp3Path, words } = await deps.synthesizeVoice(script, outDir);

  emit({ type: "progress", step: "fetching-background", label: "Fetching a background clip…" });
  const contextQuery = await deps.deriveBackgroundQuery(script);
  const bgPath = await deps.getBackground(outDir, contextQuery);

  emit({ type: "progress", step: "rendering", label: "Rendering the video…" });
  const result = await deps.render({ id, outDir, bgPath, voicePath: mp3Path, words });

  emit({ type: "progress", step: "uploading", label: "Uploading the video…" });
  const localVideoPath = path.join(outDir, "carousel.mp4");
  const finalUrl = await deps.uploadOutput(localVideoPath, id);
  const finalResult = { ...result, url: finalUrl };

  emit({ type: "done", id, url: finalResult.url });
  return finalResult;
}
