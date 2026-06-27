import path from "node:path";
import { config } from "./config";
import { scrapeHashtag } from "./pipeline/scrape";
import { generateScript, prepareScript } from "./pipeline/script";
import { synthesizeVoice } from "./pipeline/tts";
import { getBackground } from "./pipeline/background";
import { renderCarousel } from "./pipeline/render";
import type { PipelineDeps } from "./pipeline/types";

export function buildDeps(): PipelineDeps {
  return {
    scrape(hashtag) {
      return scrapeHashtag(hashtag, { token: config.apifyToken });
    },

    generateScript(input) {
      return generateScript(input, { apiKey: config.anthropicApiKey, model: config.anthropicModel });
    },

    prepareScript: (raw) => prepareScript(raw, { apiKey: config.anthropicApiKey, model: config.anthropicModel }),

    synthesizeVoice(script, outDir) {
      const mp3Path = path.join(outDir, "voice.mp3");
      return synthesizeVoice(script, {
        apiKey: config.elevenLabsApiKey,
        voiceId: config.elevenLabsVoiceId,
        mp3Path,
      });
    },

    getBackground(outDir) {
      const destPath = path.join(outDir, "bg.mp4");
      return getBackground({
        localDir: config.backgroundsDir,
        pexelsApiKey: config.pexelsApiKey,
        pexelsQuery: config.pexelsQuery,
        destPath,
      });
    },

    render(input) {
      return renderCarousel(input);
    },
  };
}
