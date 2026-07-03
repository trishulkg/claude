import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

const VIDEO_EXT = new Set([".mp4", ".mov", ".webm", ".mkv"]);

export function listLocalBackgrounds(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => VIDEO_EXT.has(path.extname(f).toLowerCase()))
    .map((f) => path.join(dir, f));
}

export function pickRandom<T>(items: T[], rng: () => number = Math.random): T {
  if (items.length === 0) throw new Error("pickRandom: empty array");
  return items[Math.floor(rng() * items.length)];
}

export interface PexelsVideoFile {
  link: string;
  width: number;
  height: number;
  file_type: string;
}
export interface PexelsVideo {
  video_files: PexelsVideoFile[];
}
interface PexelsResponse {
  videos: PexelsVideo[];
}

export function pickPortraitFile(video: PexelsVideo): string | null {
  const portrait = video.video_files
    .filter((f) => f.file_type === "video/mp4" && f.height > f.width)
    .sort((a, b) => b.height - a.height);
  return portrait[0]?.link ?? null;
}

export async function fetchPexelsBackground(opts: {
  apiKey: string;
  query: string;
  destPath: string;
  rng?: () => number;
}): Promise<string> {
  const { apiKey, query, destPath, rng = Math.random } = opts;
  const res = await fetch(
    `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=portrait&per_page=20`,
    { headers: { Authorization: apiKey } },
  );
  if (!res.ok) throw new Error(`Pexels API error ${res.status}`);
  const data = (await res.json()) as PexelsResponse;
  const candidates = data.videos.map(pickPortraitFile).filter((l): l is string => !!l);
  if (candidates.length === 0) throw new Error(`Pexels returned no portrait videos for "${query}".`);
  const link = pickRandom(candidates, rng);
  const fileRes = await fetch(link);
  if (!fileRes.ok) throw new Error(`Failed to download background (${fileRes.status}).`);
  await fsp.writeFile(destPath, Buffer.from(await fileRes.arrayBuffer()));
  return destPath;
}

export async function getBackground(opts: {
  localDir: string;
  pexelsApiKey: string;
  pexelsQuery: string;
  destPath: string;
  contextQuery?: string;
  fetchBg?: typeof fetchPexelsBackground;
}): Promise<string> {
  const { fetchBg = fetchPexelsBackground } = opts;
  const local = listLocalBackgrounds(opts.localDir);
  if (local.length > 0) return pickRandom(local);
  if (!opts.pexelsApiKey) {
    throw new Error(
      "No local backgrounds found and PEXELS_API_KEY is not set. Add a clip to assets/backgrounds/ or set PEXELS_API_KEY.",
    );
  }
  if (opts.contextQuery) {
    try {
      return await fetchBg({
        apiKey: opts.pexelsApiKey,
        query: opts.contextQuery,
        destPath: opts.destPath,
      });
    } catch (err) {
      console.warn(`[background] contextual query "${opts.contextQuery}" failed, falling back:`, err);
    }
  }
  return fetchBg({
    apiKey: opts.pexelsApiKey,
    query: opts.pexelsQuery,
    destPath: opts.destPath,
  });
}
