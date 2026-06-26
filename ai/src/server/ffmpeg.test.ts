import { describe, it, expect } from "vitest";
import { buildRenderArgs, escapeSubtitlePath } from "./ffmpeg";

describe("escapeSubtitlePath", () => {
  it("escapes colons and backslashes for the subtitles filter", () => {
    expect(escapeSubtitlePath("/tmp/a:b")).toBe("/tmp/a\\:b");
  });
});

describe("buildRenderArgs", () => {
  const args = buildRenderArgs({
    bgPath: "bg.mp4",
    voicePath: "voice.mp3",
    srtPath: "captions.srt",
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
  it("puts the output path last", () => {
    expect(args[args.length - 1]).toBe("out.mp4");
  });
});

describe("buildRenderArgs with empty srtPath", () => {
  const args = buildRenderArgs({
    bgPath: "bg.mp4",
    voicePath: "voice.mp3",
    srtPath: "",
    durationSec: 10,
    outPath: "out.mp4",
  });

  it("omits subtitles= filter when srtPath is empty", () => {
    const vf = args[args.indexOf("-vf") + 1];
    expect(vf).not.toContain("subtitles=");
    expect(vf).toContain("crop=1080:1920");
  });
});
