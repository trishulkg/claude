import { describe, it, expect } from "vitest";
import { getPublicVideoUrl } from "./publicUrl";

describe("getPublicVideoUrl", () => {
  it("uploads to S3 and returns its url when outputS3Bucket is set", async () => {
    const { url, close } = await getPublicVideoUrl("/out/id1/carousel.mp4", {
      outputS3Bucket: "my-bucket",
      uploadToS3: async (filePath) => `https://my-bucket.s3.example/${filePath}`,
    });
    expect(url).toBe("https://my-bucket.s3.example//out/id1/carousel.mp4");
    await expect(close()).resolves.toBeUndefined();
  });
});
