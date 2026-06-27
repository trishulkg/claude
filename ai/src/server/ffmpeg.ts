import { spawn } from "node:child_process";
import { config } from "./config";

export interface RenderArgs {
  bgPath: string;
  voicePath: string;
  srtPath: string;
  durationSec: number;
  outPath: string;
}

export function escapeSubtitlePath(p: string): string {
  return p.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

/** True if `ffmpeg -filters` output lists the `subtitles` filter (needs a libass build). */
export function parseHasSubtitlesFilter(filtersOutput: string): boolean {
  // filter rows look like: " T.. subtitles         V->V  Render text subtitles ..."
  return /^\s*\S+\s+subtitles\b/m.test(filtersOutput);
}

let subtitlesFilterCache: boolean | undefined;
export async function hasSubtitlesFilter(): Promise<boolean> {
  if (subtitlesFilterCache !== undefined) return subtitlesFilterCache;
  try {
    const out = await runProcess(config.ffmpegPath, ["-hide_banner", "-filters"]);
    subtitlesFilterCache = parseHasSubtitlesFilter(out);
  } catch {
    subtitlesFilterCache = false;
  }
  return subtitlesFilterCache;
}

export function buildRenderArgs(a: RenderArgs): string[] {
  const style =
    "FontSize=18,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000," +
    "BorderStyle=1,Outline=3,Shadow=0,Alignment=2,MarginV=160";
  const base = `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920`;
  const vf = a.srtPath
    ? `${base},subtitles='${escapeSubtitlePath(a.srtPath)}':force_style='${style}'`
    : base;
  return [
    "-y",
    "-stream_loop", "-1",
    "-i", a.bgPath,
    "-i", a.voicePath,
    "-t", String(a.durationSec),
    "-vf", vf,
    "-map", "0:v:0",
    "-map", "1:a:0",
    "-r", "30",
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "128k",
    "-shortest",
    a.outPath,
  ];
}

export function runProcess(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args);
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve(stdout)
        : reject(new Error(`${cmd} exited ${code}: ${stderr.slice(-500)}`)),
    );
  });
}

export async function assertFfmpegAvailable(): Promise<void> {
  try {
    await runProcess(config.ffmpegPath, ["-version"]);
    await runProcess(config.ffprobePath, ["-version"]);
  } catch {
    throw new Error("ffmpeg/ffprobe not found on PATH. Install it (macOS: `brew install ffmpeg`).");
  }
}

export async function probeDurationSec(filePath: string): Promise<number> {
  const out = await runProcess(config.ffprobePath, [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const dur = parseFloat(out.trim());
  if (!Number.isFinite(dur)) throw new Error(`Could not read duration of ${filePath}`);
  return dur;
}

export async function runFfmpeg(args: string[]): Promise<void> {
  await runProcess(config.ffmpegPath, args);
}
