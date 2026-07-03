import fsp from "node:fs/promises";
import path from "node:path";
import { buildAss } from "../captions";
import { buildRenderArgs, hasSubtitlesFilter, probeDurationSec, runFfmpeg } from "../ffmpeg";
import type { CarouselResult, Word } from "./types";

export async function renderCarousel(input: {
  id: string;
  outDir: string;
  bgPath: string;
  voicePath: string;
  words: Word[];
}): Promise<CarouselResult> {
  let subtitlePath = "";
  if (input.words.length > 0) {
    if (await hasSubtitlesFilter()) {
      subtitlePath = path.join(input.outDir, "captions.ass");
      await fsp.writeFile(subtitlePath, buildAss(input.words), "utf8");
    } else {
      console.warn(
        "[render] this ffmpeg has no 'subtitles' filter (libass missing) — rendering without burned-in captions. " +
          "Install a libass-enabled ffmpeg (e.g. `brew install ffmpeg-full`) to enable captions.",
      );
    }
  }
  const durationSec = await probeDurationSec(input.voicePath);
  const outPath = path.join(input.outDir, "carousel.mp4");
  await runFfmpeg(
    buildRenderArgs({ bgPath: input.bgPath, voicePath: input.voicePath, subtitlePath, durationSec, outPath }),
  );
  return { id: input.id, url: `/output/${input.id}/carousel.mp4` };
}
