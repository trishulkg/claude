import { pickRandom } from "./background";

export const DEFAULT_DARK_JOKE_SUBREDDITS = [
  "darkjokes",
  "DarkJokeCentral",
  "2meirl4meirl",
  "blackhumor",
  "OffensiveJokes",
  "imgoingtohellforthis",
  "DarkHumorAndMemes",
  "MorbidHumor",
  "EdgyMemes",
  "DeadBabyJokes",
];

const SIX_HOURS_SECONDS = 6 * 60 * 60;

export interface RedditPost {
  subreddit: string;
  title: string;
  selftext: string;
  score: number;
  createdUtc: number;
  permalink: string;
}

interface RawRedditChild {
  data: {
    subreddit?: string;
    title?: string;
    selftext?: string;
    score?: number;
    created_utc?: number;
    permalink?: string;
    stickied?: boolean;
    is_self?: boolean;
  };
}

/** Strip reddit markdown/links/HTML entities down to plain spoken text. */
export function cleanRedditText(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x200B;/gi, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // markdown links -> link text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_~^]/g, "")
    .replace(/^>\s?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isUsableJokePost(raw: RawRedditChild["data"]): boolean {
  if (raw.stickied) return false;
  if (raw.is_self === false) return false;
  const selftext = (raw.selftext ?? "").trim();
  if (!selftext || selftext === "[removed]" || selftext === "[deleted]") return false;
  if (!(raw.title ?? "").trim()) return false;
  return true;
}

export function mapListing(json: unknown, subreddit: string): RedditPost[] {
  const children = ((json as { data?: { children?: RawRedditChild[] } })?.data?.children ?? []) as RawRedditChild[];
  return children
    .map((c) => c.data)
    .filter(isUsableJokePost)
    .map((d) => ({
      subreddit,
      title: d.title!.trim(),
      selftext: d.selftext!.trim(),
      score: d.score ?? 0,
      createdUtc: d.created_utc ?? 0,
      permalink: d.permalink ?? "",
    }));
}

/** Combine a post's title (setup) and body (punchline) into one spoken script. */
export function jokeToScript(post: RedditPost): string {
  const title = cleanRedditText(post.title);
  const body = cleanRedditText(post.selftext);
  return body ? `${title} ${body}` : title;
}

export function pickRandomJoke(posts: RedditPost[], rng: () => number = Math.random): RedditPost {
  return pickRandom(posts, rng);
}

export interface RedditDeps {
  clientId: string;
  clientSecret: string;
  userAgent: string;
  subreddits?: string[];
  fetchFn?: typeof fetch;
  now?: () => number;
  rng?: () => number;
}

export async function getRedditAccessToken(deps: RedditDeps): Promise<string> {
  const { clientId, clientSecret, userAgent, fetchFn = fetch } = deps;
  if (!clientId || !clientSecret) {
    throw new Error("REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET are not set (required for reddit mode).");
  }
  const res = await fetchFn("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": userAgent,
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`Reddit auth failed (${res.status}).`);
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("Reddit auth response did not include an access token.");
  return data.access_token;
}

/** Fetch a subreddit's newest posts and narrow to the top-scored ones from the last 6 hours. */
export async function fetchTopPostsLast6h(
  subreddit: string,
  accessToken: string,
  deps: Pick<RedditDeps, "userAgent" | "fetchFn" | "now">,
): Promise<RedditPost[]> {
  const { userAgent, fetchFn = fetch, now = () => Date.now() / 1000 } = deps;
  const res = await fetchFn(`https://oauth.reddit.com/r/${subreddit}/new?limit=100&raw_json=1`, {
    headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": userAgent },
  });
  if (!res.ok) throw new Error(`Reddit fetch failed for r/${subreddit} (${res.status}).`);
  const json = await res.json();
  const cutoff = now() - SIX_HOURS_SECONDS;
  return mapListing(json, subreddit)
    .filter((p) => p.createdUtc >= cutoff)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

/** Fetch dark-joke posts from the last 6h across the configured subreddits and pick one at random. */
export async function getRedditJoke(
  deps: RedditDeps,
): Promise<{ text: string; subreddit: string; permalink: string }> {
  const { subreddits = DEFAULT_DARK_JOKE_SUBREDDITS, rng = Math.random } = deps;
  const accessToken = await getRedditAccessToken(deps);

  const settled = await Promise.allSettled(
    subreddits.map((sub) => fetchTopPostsLast6h(sub, accessToken, deps)),
  );
  const pool = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  if (pool.length === 0) {
    throw new Error("No dark jokes found in the last 6 hours across the configured subreddits.");
  }

  const post = pickRandomJoke(pool, rng);
  return { text: jokeToScript(post), subreddit: post.subreddit, permalink: post.permalink };
}
