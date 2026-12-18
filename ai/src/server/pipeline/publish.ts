import type { Emit } from "./types";
import { publishVideoToInstagram, type InstagramDeps } from "./instagram";
import { getPublicVideoUrl } from "./publicUrl";

export interface PublishInput {
  localVideoPath: string;
  caption: string;
}

export interface PublishDeps {
  igUserId: string;
  igAccessToken: string;
  outputS3Bucket: string;
  uploadToS3(filePath: string): Promise<string>;
  getPublicUrl?: typeof getPublicVideoUrl;
  publishToInstagram?: (videoUrl: string, caption: string, deps: InstagramDeps) => Promise<string>;
}

export async function publishCarousel(
  input: PublishInput,
  deps: PublishDeps,
  emit: Emit,
): Promise<{ mediaId: string }> {
  const { getPublicUrl = getPublicVideoUrl, publishToInstagram = publishVideoToInstagram } = deps;

  emit({ type: "progress", step: "exposing", label: "Making the video reachable by Instagram…" });
  const { url, close } = await getPublicUrl(input.localVideoPath, {
    outputS3Bucket: deps.outputS3Bucket,
    uploadToS3: deps.uploadToS3,
  });

  try {
    emit({ type: "progress", step: "publishing-instagram", label: "Publishing to Instagram…" });
    const mediaId = await publishToInstagram(url, input.caption, {
      igUserId: deps.igUserId,
      igAccessToken: deps.igAccessToken,
    });
    emit({ type: "published", mediaId });
    return { mediaId };
  } finally {
    await close();
  }
}
