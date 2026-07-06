import { describe, it, expect, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { generateCarousel } from "./run";
import type { PipelineDeps, SseEvent } from "./types";

const outRoot = fs.mkdtempSync(path.join(os.tmpdir(), "carousels-"));
afterAll(() => fs.rmSync(outRoot, { recursive: true, force: true }));

function fakeDeps(calls: string[], bgQueries: string[] = []): PipelineDeps {
  return {
    async scrape() {
      calls.push("scrape");
      return [{ caption: "trend", views: 1 }];
    },
    async generateScript() {
      calls.push("script");
      return "generated script";
    },
    async prepareScript() { calls.push("prep"); return "prepared script"; },
    async getRedditJoke() {
      calls.push("reddit");
      return { text: "why did the chicken cross the road to the morgue", subreddit: "darkjokes", permalink: "/r/darkjokes/1" };
    },
    async synthesizeVoice() {
      calls.push("tts");
      return { mp3Path: "voice.mp3", words: [{ text: "hi", start: 0, end: 1 }] };
    },
    async deriveBackgroundQuery(script) {
      calls.push("query");
      return `query for ${script}`;
    },
    async getBackground(_outDir, contextQuery) {
      calls.push("bg");
      bgQueries.push(contextQuery);
      return "bg.mp4";
    },
    async render({ id }) {
      calls.push("render");
      return { id, url: `/output/${id}/carousel.mp4` };
    },
    async uploadOutput(_filePath, id) {
      calls.push("upload");
      return `https://example-bucket.s3.amazonaws.com/${id}/carousel.mp4?signed=1`;
    },
  };
}

describe("generateCarousel", () => {
  it("hashtag mode runs all steps in order and emits done", async () => {
    const calls: string[] = [];
    const bgQueries: string[] = [];
    const events: SseEvent[] = [];
    const result = await generateCarousel({ mode: "hashtag", text: "#fitness" }, fakeDeps(calls, bgQueries), (e) => events.push(e), outRoot);

    expect(calls).toEqual(["scrape", "script", "tts", "query", "bg", "render", "upload"]);
    expect(bgQueries).toEqual(["query for generated script"]);
    expect(events.map((e) => (e.type === "progress" ? e.step : e.type))).toEqual([
      "scraping",
      "writing-script",
      "generating-voice",
      "fetching-background",
      "rendering",
      "uploading",
      "done",
    ]);
    expect(result.url).toContain("/carousel.mp4");
  });

  it("script mode skips scrape and script generation", async () => {
    const calls: string[] = [];
    const events: SseEvent[] = [];
    await generateCarousel({ mode: "script", text: "my own script" }, fakeDeps(calls), (e) => events.push(e), outRoot);

    expect(calls).toEqual(["prep", "tts", "query", "bg", "render", "upload"]);
    expect(events.map((e) => (e.type === "progress" ? e.step : e.type))).toEqual([
      "preparing-script",
      "generating-voice",
      "fetching-background",
      "rendering",
      "uploading",
      "done",
    ]);
  });

  it("reddit mode fetches a joke and prepares it as the script", async () => {
    const calls: string[] = [];
    const events: SseEvent[] = [];
    await generateCarousel({ mode: "reddit", text: "" }, fakeDeps(calls), (e) => events.push(e), outRoot);

    expect(calls).toEqual(["reddit", "prep", "tts", "query", "bg", "render", "upload"]);
    expect(events.map((e) => (e.type === "progress" ? e.step : e.type))).toEqual([
      "fetching-jokes",
      "preparing-script",
      "generating-voice",
      "fetching-background",
      "rendering",
      "uploading",
      "done",
    ]);
  });
});
