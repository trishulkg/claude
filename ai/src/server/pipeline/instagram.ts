const GRAPH_API = "https://graph.facebook.com/v21.0";

export interface InstagramDeps {
  igUserId: string;
  igAccessToken: string;
  fetchFn?: typeof fetch;
  pollIntervalMs?: number;
  pollTimeoutMs?: number;
}

async function graphFetch(
  fetchFn: typeof fetch,
  url: string,
  params: Record<string, string>,
  method: "GET" | "POST",
): Promise<any> {
  const qs = new URLSearchParams(params);
  const res = await fetchFn(method === "GET" ? `${url}?${qs}` : url, {
    method,
    headers: method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : undefined,
    body: method === "POST" ? qs : undefined,
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Instagram Graph API error ${res.status}: ${JSON.stringify(body)}`);
  return body;
}

export async function createVideoContainer(videoUrl: string, caption: string, deps: InstagramDeps): Promise<string> {
  const { igUserId, igAccessToken, fetchFn = fetch } = deps;
  if (!igUserId) throw new Error("IG_USER_ID is not set.");
  if (!igAccessToken) throw new Error("IG_ACCESS_TOKEN is not set.");
  const body = await graphFetch(
    fetchFn,
    `${GRAPH_API}/${igUserId}/media`,
    { video_url: videoUrl, media_type: "REELS", caption, access_token: igAccessToken },
    "POST",
  );
  return body.id as string;
}

export async function waitUntilContainerReady(containerId: string, deps: InstagramDeps): Promise<void> {
  const { igAccessToken, fetchFn = fetch, pollIntervalMs = 5000, pollTimeoutMs = 300_000 } = deps;
  const deadline = Date.now() + pollTimeoutMs;
  while (Date.now() < deadline) {
    const body = await graphFetch(
      fetchFn,
      `${GRAPH_API}/${containerId}`,
      { fields: "status_code", access_token: igAccessToken },
      "GET",
    );
    if (body.status_code === "FINISHED") return;
    if (body.status_code === "ERROR" || body.status_code === "EXPIRED") {
      throw new Error(`Instagram container ${containerId} failed: ${body.status_code}`);
    }
    await new Promise((r) => setTimeout(r, pollIntervalMs));
  }
  throw new Error(`Instagram container ${containerId} did not finish processing within ${pollTimeoutMs}ms`);
}

export async function publishContainer(containerId: string, deps: InstagramDeps): Promise<string> {
  const { igUserId, igAccessToken, fetchFn = fetch } = deps;
  const body = await graphFetch(
    fetchFn,
    `${GRAPH_API}/${igUserId}/media_publish`,
    { creation_id: containerId, access_token: igAccessToken },
    "POST",
  );
  return body.id as string;
}

export async function publishVideoToInstagram(
  videoUrl: string,
  caption: string,
  deps: InstagramDeps,
): Promise<string> {
  const containerId = await createVideoContainer(videoUrl, caption, deps);
  await waitUntilContainerReady(containerId, deps);
  return publishContainer(containerId, deps);
}
