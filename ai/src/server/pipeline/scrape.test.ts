import { describe, it, expect } from "vitest";
import { mapItems } from "./scrape";

describe("mapItems", () => {
  it("maps caption and view count, dropping caption-less items", () => {
    const out = mapItems([
      { caption: "first", videoPlayCount: 500 },
      { caption: "second", videoViewCount: 200 },
      { caption: "   ", videoPlayCount: 999 },
      { videoPlayCount: 10 },
    ]);
    expect(out).toEqual([
      { caption: "first", views: 500 },
      { caption: "second", views: 200 },
    ]);
  });
});
