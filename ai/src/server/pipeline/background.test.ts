import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listLocalBackgrounds, pickRandom, pickPortraitFile, getBackground } from "./background";

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "bg-"));
  fs.writeFileSync(path.join(dir, "a.mp4"), "x");
  fs.writeFileSync(path.join(dir, "b.MOV"), "x");
  fs.writeFileSync(path.join(dir, "notes.txt"), "x");
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("listLocalBackgrounds", () => {
  it("returns only video files", () => {
    expect(listLocalBackgrounds(dir).sort()).toEqual(
      [path.join(dir, "a.mp4"), path.join(dir, "b.MOV")].sort(),
    );
  });
  it("returns [] for a missing dir", () => {
    expect(listLocalBackgrounds(path.join(dir, "nope"))).toEqual([]);
  });
});

describe("pickRandom", () => {
  it("uses the injected rng deterministically", () => {
    expect(pickRandom(["a", "b", "c"], () => 0.5)).toBe("b");
  });
  it("throws on empty", () => {
    expect(() => pickRandom([])).toThrow();
  });
});

describe("pickPortraitFile", () => {
  it("returns the tallest portrait mp4 link", () => {
    const link = pickPortraitFile({
      video_files: [
        { link: "land", width: 1920, height: 1080, file_type: "video/mp4" },
        { link: "tall", width: 1080, height: 1920, file_type: "video/mp4" },
      ],
    });
    expect(link).toBe("tall");
  });
  it("returns null when no portrait mp4", () => {
    expect(pickPortraitFile({ video_files: [{ link: "x", width: 1920, height: 1080, file_type: "video/mp4" }] })).toBeNull();
  });
});

describe("getBackground contextual query", () => {
  const noLocal = path.join(os.tmpdir(), "bg-none-nope");
  const base = { localDir: noLocal, pexelsApiKey: "key", pexelsQuery: "satisfying", destPath: "/tmp/bg.mp4" };

  it("searches Pexels with the contextual query when provided", async () => {
    const queries: string[] = [];
    await getBackground({
      ...base,
      contextQuery: "gym workout india",
      fetchBg: async ({ query }) => { queries.push(query); return "/tmp/bg.mp4"; },
    });
    expect(queries).toEqual(["gym workout india"]);
  });

  it("falls back to the configured query when the contextual search fails", async () => {
    const queries: string[] = [];
    await getBackground({
      ...base,
      contextQuery: "gym workout india",
      fetchBg: async ({ query }) => {
        queries.push(query);
        if (query === "gym workout india") throw new Error("no portrait videos");
        return "/tmp/bg.mp4";
      },
    });
    expect(queries).toEqual(["gym workout india", "satisfying"]);
  });

  it("uses the configured query directly when no contextual query", async () => {
    const queries: string[] = [];
    await getBackground({
      ...base,
      contextQuery: "",
      fetchBg: async ({ query }) => { queries.push(query); return "/tmp/bg.mp4"; },
    });
    expect(queries).toEqual(["satisfying"]);
  });
});
