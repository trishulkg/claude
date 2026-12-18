import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import localtunnel from "localtunnel";

export interface PublicUrl {
  url: string;
  close: () => Promise<void>;
}

// shortcut: localtunnel's free relay can be slow/flaky; set OUTPUT_S3_BUCKET for anything beyond testing.
async function servePubliclyTemporarily(filePath: string): Promise<PublicUrl> {
  const server = http.createServer((_req, res) => {
    res.setHeader("Content-Type", "video/mp4");
    fs.createReadStream(filePath).pipe(res);
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as AddressInfo).port;
  const tunnel = await localtunnel({ port });
  return {
    url: tunnel.url,
    close: async () => {
      tunnel.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

/** A publicly fetchable URL for Instagram to pull the video from: reuses S3 if configured, else a temporary tunnel. */
export async function getPublicVideoUrl(
  localPath: string,
  deps: { outputS3Bucket: string; uploadToS3: (filePath: string) => Promise<string> },
): Promise<PublicUrl> {
  if (deps.outputS3Bucket) {
    const url = await deps.uploadToS3(localPath);
    return { url, close: async () => {} };
  }
  return servePubliclyTemporarily(localPath);
}
