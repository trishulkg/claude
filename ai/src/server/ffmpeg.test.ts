import { describe, it, expect } from "vitest";
import { buildRenderArgs, escapeSubtitlePath, parseHasSubtitlesFilter } from "./ffmpeg";

describe("escapeSubtitlePath", () => {
  it("escapes colons and backslashes for the subtitles filter", () => {
    expect(escapeSubtitlePath("/tmp/a:b")).toBe("/tmp/a\\:b");
  });
});

describe("buildRenderArgs", () => {
  const args = buildRenderArgs({
    bgPath: "bg.mp4",
    voicePath: "voice.mp3",
    subtitlePath: "captions.ass",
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
  it("does not force_style — styling lives in the .ass file", () => {
    const vf = args[args.indexOf("-vf") + 1];
    expect(vf).not.toContain("force_style");
  });
  it("puts the output path last", () => {
    expect(args[args.length - 1]).toBe("out.mp4");
  });
});

describe("parseHasSubtitlesFilter", () => {
  it("detects the subtitles filter row", () => {
    const out = " T.. scale            V->V  Scale the input video.\n ..C subtitles        V->V  Render text subtitles onto input video.\n";
    expect(parseHasSubtitlesFilter(out)).toBe(true);
  });
  it("returns false when no subtitles filter is present", () => {
    const out = " T.. scale            V->V  Scale the input video.\n T.. crop             V->V  Crop the input video.\n";
    expect(parseHasSubtitlesFilter(out)).toBe(false);
  });
  it("returns false for empty output", () => {
    expect(parseHasSubtitlesFilter("")).toBe(false);
  });
});

describe("buildRenderArgs with empty subtitlePath", () => {
  const args = buildRenderArgs({
    bgPath: "bg.mp4",
    voicePath: "voice.mp3",
    subtitlePath: "",
    durationSec: 10,
    outPath: "out.mp4",
  });

  it("omits subtitles= filter when subtitlePath is empty", () => {
    const vf = args[args.indexOf("-vf") + 1];
    expect(vf).not.toContain("subtitles=");
    expect(vf).toContain("crop=1080:1920");
  });
});
