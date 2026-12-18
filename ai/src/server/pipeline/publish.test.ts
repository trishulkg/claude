import { describe, it, expect } from "vitest";
import { publishCarousel, type PublishDeps } from "./publish";
import type { SseEvent } from "./types";

function fakeDeps(calls: string[], overrides: Partial<PublishDeps> = {}): PublishDeps {
  return {
    igUserId: "123",
    igAccessToken: "tok",
    outputS3Bucket: "",
    async uploadToS3(filePath) {
      calls.push(`uploadToS3:${filePath}`);
      return `https://bucket.example/${filePath}`;
    },
    async getPublicUrl(localPath) {
      calls.push(`getPublicUrl:${localPath}`);
      return { url: "https://tunnel.example/v.mp4", close: async () => void calls.push("close") };
    },
    async publishToInstagram(videoUrl, caption) {
      calls.push(`publishToInstagram:${videoUrl}:${caption}`);
      return "media-1";
    },
    ...overrides,
  };
}

describe("publishCarousel", () => {
  it("gets a public url, publishes, closes, and emits published", async () => {
    const calls: string[] = [];
    const events: SseEvent[] = [];
    const result = await publishCarousel(
      { localVideoPath: "/out/id1/carousel.mp4", caption: "hi" },
      fakeDeps(calls),
      (e) => events.push(e),
    );

    expect(result).toEqual({ mediaId: "media-1" });
    expect(calls).toEqual([
      "getPublicUrl:/out/id1/carousel.mp4",
      "publishToInstagram:https://tunnel.example/v.mp4:hi",
      "close",
    ]);
    expect(events.map((e) => (e.type === "progress" ? e.step : e.type))).toEqual([
      "exposing",
      "publishing-instagram",
      "published",
    ]);
  });

  it("closes the public url even if publishing throws", async () => {
    const calls: string[] = [];
    await expect(
      publishCarousel(
        { localVideoPath: "/out/id1/carousel.mp4", caption: "hi" },
        fakeDeps(calls, {
          async publishToInstagram() {
            calls.push("publishToInstagram:fail");
            throw new Error("boom");
          },
        }),
        () => {},
      ),
    ).rejects.toThrow("boom");
    expect(calls).toContain("close");
  });
});
