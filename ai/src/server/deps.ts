import path from "node:path";
import { config } from "./config";
import { scrapeHashtag } from "./pipeline/scrape";
import { getRedditJoke } from "./pipeline/reddit";
import { deriveBackgroundQuery, generateScript, prepareScript } from "./pipeline/script";
import { synthesizeVoice } from "./pipeline/tts";
import { getBackground } from "./pipeline/background";
import { renderCarousel } from "./pipeline/render";
import { uploadOutput } from "./pipeline/upload";
import type { PipelineDeps } from "./pipeline/types";
import type { PublishDeps } from "./pipeline/publish";

export function buildDeps(): PipelineDeps {
  return {
    scrape(hashtag) {
      return scrapeHashtag(hashtag, { token: config.apifyToken });
    },

    generateScript(input) {
      return generateScript(input, { apiKey: config.anthropicApiKey, model: config.anthropicModel });
    },

    prepareScript: (raw) => prepareScript(raw, { apiKey: config.anthropicApiKey, model: config.anthropicModel }),

    getRedditJoke() {
      return getRedditJoke({
        clientId: config.redditClientId,
        clientSecret: config.redditClientSecret,
        userAgent: config.redditUserAgent,
        subreddits: config.darkJokeSubreddits,
      });
    },

    synthesizeVoice(script, outDir) {
      const mp3Path = path.join(outDir, "voice.mp3");
      return synthesizeVoice(script, {
        apiKey: config.elevenLabsApiKey,
        voiceId: config.elevenLabsVoiceId,
        mp3Path,
      });
    },

    deriveBackgroundQuery: (script) =>
      deriveBackgroundQuery(script, { apiKey: config.anthropicApiKey, model: config.anthropicModel }),

    getBackground(outDir, contextQuery) {
      const destPath = path.join(outDir, "bg.mp4");
      return getBackground({
        localDir: config.backgroundsDir,
        pexelsApiKey: config.pexelsApiKey,
        pexelsQuery: config.pexelsQuery,
        destPath,
        contextQuery,
      });
    },

    render(input) {
      return renderCarousel(input);
    },

    async uploadOutput(filePath, id) {
      if (!config.outputS3Bucket) {
        return `/output/${id}/carousel.mp4`;
      }
      return uploadOutput(filePath, `${id}/carousel.mp4`, {
        bucket: config.outputS3Bucket,
        prefix: config.outputS3Prefix,
      });
    },
  };
}

export function buildPublishDeps(): PublishDeps {
  return {
    igUserId: config.igUserId,
    igAccessToken: config.igAccessToken,
    outputS3Bucket: config.outputS3Bucket,
    uploadToS3(filePath) {
      return uploadOutput(filePath, `${path.basename(path.dirname(filePath))}/carousel.mp4`, {
        bucket: config.outputS3Bucket,
        prefix: config.outputS3Prefix,
      });
    },
  };
}
