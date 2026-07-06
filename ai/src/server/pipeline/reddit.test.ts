import { describe, it, expect, vi } from "vitest";
import {
  cleanRedditText,
  mapListing,
  jokeToScript,
  pickRandomJoke,
  getRedditAccessToken,
  fetchTopPostsLast6h,
  getRedditJoke,
  type RedditPost,
} from "./reddit";

describe("cleanRedditText", () => {
  it("decodes HTML entities and strips markdown links/emphasis", () => {
    expect(cleanRedditText("I love **cats** &amp; [dogs](https://example.com)")).toBe("I love cats & dogs");
  });
  it("strips quote markers and collapses whitespace", () => {
    expect(cleanRedditText("> quoted line\n\n  extra   spaces")).toBe("quoted line extra spaces");
  });
});

describe("mapListing", () => {
  function child(overrides: Record<string, unknown>) {
    return {
      data: {
        subreddit: "darkjokes",
        title: "setup",
        selftext: "punchline",
        score: 10,
        created_utc: 1000,
        permalink: "/r/darkjokes/1",
        stickied: false,
        is_self: true,
        ...overrides,
      },
    };
  }

  it("maps usable self posts", () => {
    const out = mapListing({ data: { children: [child({})] } }, "darkjokes");
    expect(out).toEqual([
      { subreddit: "darkjokes", title: "setup", selftext: "punchline", score: 10, createdUtc: 1000, permalink: "/r/darkjokes/1" },
    ]);
  });

  it("drops stickied posts, non-self posts, and removed/deleted/empty bodies", () => {
    const out = mapListing(
      {
        data: {
          children: [
            child({ stickied: true }),
            child({ is_self: false }),
            child({ selftext: "[removed]" }),
            child({ selftext: "[deleted]" }),
            child({ selftext: "  " }),
            child({ title: "  " }),
          ],
        },
      },
      "darkjokes",
    );
    expect(out).toEqual([]);
  });
});

describe("jokeToScript", () => {
  const base: RedditPost = { subreddit: "darkjokes", title: "Why?", selftext: "Because.", score: 1, createdUtc: 1, permalink: "/x" };
  it("joins title and cleaned body", () => {
    expect(jokeToScript(base)).toBe("Why? Because.");
  });
  it("falls back to just the title when there's no body", () => {
    expect(jokeToScript({ ...base, selftext: "" })).toBe("Why?");
  });
});

describe("pickRandomJoke", () => {
  it("uses the injected rng to select deterministically", () => {
    const posts: RedditPost[] = [
      { subreddit: "a", title: "1", selftext: "", score: 1, createdUtc: 1, permalink: "/1" },
      { subreddit: "b", title: "2", selftext: "", score: 1, createdUtc: 1, permalink: "/2" },
      { subreddit: "c", title: "3", selftext: "", score: 1, createdUtc: 1, permalink: "/3" },
    ];
    expect(pickRandomJoke(posts, () => 0).title).toBe("1");
    expect(pickRandomJoke(posts, () => 0.99).title).toBe("3");
  });
});

describe("getRedditAccessToken", () => {
  it("throws when credentials are missing", async () => {
    await expect(getRedditAccessToken({ clientId: "", clientSecret: "", userAgent: "ua" })).rejects.toThrow(
      /REDDIT_CLIENT_ID/,
    );
  });

  it("posts client-credentials and returns the access token", async () => {
    const fetchFn = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ access_token: "tok" }), { status: 200 }));
    const token = await getRedditAccessToken({ clientId: "id", clientSecret: "secret", userAgent: "ua", fetchFn: fetchFn as unknown as typeof fetch });
    expect(token).toBe("tok");
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://www.reddit.com/api/v1/access_token");
    expect(init?.body).toBe("grant_type=client_credentials");
  });

  it("throws on a non-ok response", async () => {
    const fetchFn = vi.fn(async () => new Response("nope", { status: 401 }));
    await expect(
      getRedditAccessToken({ clientId: "id", clientSecret: "secret", userAgent: "ua", fetchFn: fetchFn as unknown as typeof fetch }),
    ).rejects.toThrow(/401/);
  });
});

describe("fetchTopPostsLast6h", () => {
  function listingResponse(posts: Array<{ title: string; score: number; createdUtc: number }>) {
    return new Response(
      JSON.stringify({
        data: {
          children: posts.map((p) => ({
            data: {
              subreddit: "darkjokes",
              title: p.title,
              selftext: "punchline",
              score: p.score,
              created_utc: p.createdUtc,
              permalink: `/r/darkjokes/${p.title}`,
              stickied: false,
              is_self: true,
            },
          })),
        },
      }),
      { status: 200 },
    );
  }

  it("filters to the last 6h, sorts by score desc, and caps at 10", async () => {
    const now = 100_000;
    const posts = [
      { title: "too-old", score: 999, createdUtc: now - 6 * 3600 - 1 },
      { title: "low", score: 1, createdUtc: now - 100 },
      { title: "high", score: 50, createdUtc: now - 200 },
      { title: "mid", score: 10, createdUtc: now - 300 },
    ];
    const fetchFn = vi.fn(async () => listingResponse(posts));
    const out = await fetchTopPostsLast6h("darkjokes", "tok", { userAgent: "ua", fetchFn: fetchFn as unknown as typeof fetch, now: () => now });
    expect(out.map((p) => p.title)).toEqual(["high", "mid", "low"]);
  });

  it("throws on a non-ok response", async () => {
    const fetchFn = vi.fn(async () => new Response("nope", { status: 500 }));
    await expect(
      fetchTopPostsLast6h("darkjokes", "tok", { userAgent: "ua", fetchFn: fetchFn as unknown as typeof fetch }),
    ).rejects.toThrow(/500/);
  });
});

describe("getRedditJoke", () => {
  it("pools posts across subreddits, tolerating individual failures, and returns a script", async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("access_token")) return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
      if (u.includes("/r/good/")) {
        return new Response(
          JSON.stringify({
            data: {
              children: [
                {
                  data: {
                    subreddit: "good",
                    title: "Setup",
                    selftext: "Punchline",
                    score: 5,
                    created_utc: Math.floor(Date.now() / 1000),
                    permalink: "/r/good/1",
                    stickied: false,
                    is_self: true,
                  },
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      return new Response("boom", { status: 500 });
    });

    const result = await getRedditJoke({
      clientId: "id",
      clientSecret: "secret",
      userAgent: "ua",
      subreddits: ["good", "broken"],
      fetchFn: fetchFn as unknown as typeof fetch,
      rng: () => 0,
    });

    expect(result).toEqual({ text: "Setup Punchline", subreddit: "good", permalink: "/r/good/1" });
  });

  it("throws when no subreddit yields a joke in the window", async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("access_token")) return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
      return new Response(JSON.stringify({ data: { children: [] } }), { status: 200 });
    });

    await expect(
      getRedditJoke({
        clientId: "id",
        clientSecret: "secret",
        userAgent: "ua",
        subreddits: ["empty"],
        fetchFn: fetchFn as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/No dark jokes found/);
  });
});
