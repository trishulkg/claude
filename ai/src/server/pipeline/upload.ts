import fsp from "node:fs/promises";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({});

export async function uploadOutput(
  filePath: string,
  key: string,
  opts: { bucket: string; prefix: string },
): Promise<string> {
  const body = await fsp.readFile(filePath);
  const objectKey = `${opts.prefix}/${key}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: opts.bucket,
      Key: objectKey,
      Body: body,
      ContentType: "video/mp4",
    }),
  );

  return getSignedUrl(s3, new GetObjectCommand({ Bucket: opts.bucket, Key: objectKey }), {
    expiresIn: 3600,
  });
}
