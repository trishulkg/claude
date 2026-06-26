import { ApifyClient } from "apify-client";
import type { ScrapedReel } from "./types";

export function mapItems(items: unknown[]): ScrapedReel[] {
  return (items as Array<Record<string, unknown>>)
    .map((it) => ({
      caption: String(it?.caption ?? "").trim(),
      views: Number(it?.videoPlayCount ?? it?.videoViewCount ?? it?.likesCount ?? 0),
    }))
    .filter((r) => r.caption.length > 0);
}

export async function scrapeHashtag(
  hashtag: string,
  deps: { token: string; resultsLimit?: number },
): Promise<ScrapedReel[]> {
  if (!deps.token) throw new Error("APIFY_TOKEN is not set (required for hashtag mode).");
  const client = new ApifyClient({ token: deps.token });
  const run = await client.actor("apify/instagram-hashtag-scraper").call({
    hashtags: [hashtag],
    resultsLimit: deps.resultsLimit ?? 10,
  });
  const { items } = await client.dataset(run.defaultDatasetId).listItems();
  const reels = mapItems(items);
  if (reels.length === 0) throw new Error(`No reels found for #${hashtag}.`);
  return reels;
}
