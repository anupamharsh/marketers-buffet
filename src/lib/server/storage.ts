import "server-only";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/*
 * Template files sit in the private "template-files" bucket. Buyers never get
 * a permanent URL: each download link is signed on request and expires.
 */
let client: S3Client | null = null;
function s3() {
  if (!client) {
    client = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION,
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID || "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "" },
    });
  }
  return client;
}

export async function signedDownload(key: string, filename: string, expiresIn = 600) {
  const cmd = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_FILES || "template-files",
    Key: key,
    ResponseContentDisposition: `attachment; filename="${filename.replace(/[^a-zA-Z0-9._ -]/g, "")}"`,
  });
  return getSignedUrl(s3(), cmd, { expiresIn });
}

/*
 * Uploads from the admin dashboard go straight from the browser to Supabase
 * Storage with a short-lived signed URL, so large files never pass through the
 * site's server (serverless requests are limited to a few MB).
 */
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

export const MEDIA_BUCKET = () => process.env.S3_BUCKET_MEDIA || "media";
export const FILES_BUCKET = () => process.env.S3_BUCKET_FILES || "template-files";
export const publicMediaUrl = (key: string) => `${process.env.SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET()}/${key.split("/").map(encodeURIComponent).join("/")}`;

export async function signedUpload(bucket: string, key: string, contentType: string) {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }), { expiresIn: 300 });
}

export async function removeObject(bucket: string, key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Server-side upload (SVGs after their safety check, and pictures copied from a paste). */
export async function putObject(bucket: string, key: string, body: Buffer, contentType: string) {
  await s3().send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable" }));
}

/** Size and type of a stored file, or null if it isn't there. */
export async function headObject(bucket: string, key: string) {
  const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
  try {
    const r = await s3().send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return { size: r.ContentLength ?? 0, type: r.ContentType ?? "" };
  } catch {
    return null;
  }
}
