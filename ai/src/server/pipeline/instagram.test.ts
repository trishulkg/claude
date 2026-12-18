import { describe, it, expect, vi } from "vitest";
import { createVideoContainer, waitUntilContainerReady, publishContainer, publishVideoToInstagram } from "./instagram";

function fakeFetch(responses: Array<{ ok: boolean; status?: number; body: unknown }>): typeof fetch {
  let i = 0;
  return vi.fn(async () => {
    const r = responses[Math.min(i, responses.length - 1)];
    i++;
    return { ok: r.ok, status: r.status ?? (r.ok ? 200 : 400), json: async () => r.body } as Response;
  }) as unknown as typeof fetch;
}

describe("createVideoContainer", () => {
  it("throws if igUserId or igAccessToken is missing", async () => {
    await expect(createVideoContainer("u", "c", { igUserId: "", igAccessToken: "t" })).rejects.toThrow(
      "IG_USER_ID",
    );
    await expect(createVideoContainer("u", "c", { igUserId: "123", igAccessToken: "" })).rejects.toThrow(
      "IG_ACCESS_TOKEN",
    );
  });

  it("returns the container id on success", async () => {
    const fetchFn = fakeFetch([{ ok: true, body: { id: "container-1" } }]);
    const id = await createVideoContainer("https://example.com/v.mp4", "caption", {
      igUserId: "123",
      igAccessToken: "tok",
      fetchFn,
    });
    expect(id).toBe("container-1");
  });

  it("throws with the response body on a non-ok response", async () => {
    const fetchFn = fakeFetch([{ ok: false, status: 400, body: { error: { message: "bad" } } }]);
    await expect(
      createVideoContainer("https://example.com/v.mp4", "caption", { igUserId: "123", igAccessToken: "tok", fetchFn }),
    ).rejects.toThrow(/400/);
  });
});

describe("waitUntilContainerReady", () => {
  it("returns once status_code is FINISHED", async () => {
    const fetchFn = fakeFetch([
      { ok: true, body: { status_code: "IN_PROGRESS" } },
      { ok: true, body: { status_code: "FINISHED" } },
    ]);
    await expect(
      waitUntilContainerReady("c1", { igUserId: "123", igAccessToken: "tok", fetchFn, pollIntervalMs: 0 }),
    ).resolves.toBeUndefined();
  });

  it("throws if status_code is ERROR", async () => {
    const fetchFn = fakeFetch([{ ok: true, body: { status_code: "ERROR" } }]);
    await expect(
      waitUntilContainerReady("c1", { igUserId: "123", igAccessToken: "tok", fetchFn, pollIntervalMs: 0 }),
    ).rejects.toThrow("ERROR");
  });

  it("throws on timeout", async () => {
    const fetchFn = fakeFetch([{ ok: true, body: { status_code: "IN_PROGRESS" } }]);
    await expect(
      waitUntilContainerReady("c1", {
        igUserId: "123",
        igAccessToken: "tok",
        fetchFn,
        pollIntervalMs: 0,
        pollTimeoutMs: 1,
      }),
    ).rejects.toThrow(/did not finish/);
  });
});

describe("publishContainer", () => {
  it("returns the published media id", async () => {
    const fetchFn = fakeFetch([{ ok: true, body: { id: "media-1" } }]);
    const id = await publishContainer("c1", { igUserId: "123", igAccessToken: "tok", fetchFn });
    expect(id).toBe("media-1");
  });
});

describe("publishVideoToInstagram", () => {
  it("creates a container, waits for it, then publishes", async () => {
    const fetchFn = fakeFetch([
      { ok: true, body: { id: "container-1" } },
      { ok: true, body: { status_code: "FINISHED" } },
      { ok: true, body: { id: "media-1" } },
    ]);
    const mediaId = await publishVideoToInstagram("https://example.com/v.mp4", "caption", {
      igUserId: "123",
      igAccessToken: "tok",
      fetchFn,
      pollIntervalMs: 0,
    });
    expect(mediaId).toBe("media-1");
  });
});
