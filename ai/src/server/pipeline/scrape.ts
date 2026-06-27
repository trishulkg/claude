import { ApifyClient } from "apify-client";
import type { ScrapedCarousel } from "./types";

export function mapItems(items: unknown[]): ScrapedCarousel[] {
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
): Promise<ScrapedCarousel[]> {
  if (!deps.token) throw new Error("APIFY_TOKEN is not set (required for hashtag mode).");
  const client = new ApifyClient({ token: deps.token });
  const run = await client.actor("apify/instagram-hashtag-scraper").call({
    hashtags: [hashtag],
    resultsLimit: deps.resultsLimit ?? 10,
  });
  const { items } = await client.dataset(run.defaultDatasetId).listItems();
  const carousels = mapItems(items);
  if (carousels.length === 0) throw new Error(`No carousels found for #${hashtag}.`);
  return carousels;
}
