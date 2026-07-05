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
  ffmpegPath: process.env.FFMPEG_PATH ?? "ffmpeg",
  ffprobePath: process.env.FFPROBE_PATH ?? "ffprobe",
  outputS3Bucket: process.env.OUTPUT_S3_BUCKET ?? "",
  outputS3Prefix: process.env.OUTPUT_S3_PREFIX ?? "ai-carousel-generator",
};
