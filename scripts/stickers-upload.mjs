// Uploads the 14 paid sticker zips to the PRIVATE files bucket (never public/).
// Run: node --env-file=.env.local scripts/stickers-upload.mjs
// Keys: sticker-packs/<slug>.zip. Buyers only ever get short-lived signed links.
import fs from "node:fs";
import path from "node:path";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const SHOP = path.join(ROOT, "client-changes", "marketers-buffet-handoff", "sticker-shop");
const catalogue = JSON.parse(fs.readFileSync(path.join(SHOP, "catalogue.json"), "utf8"));
const bucket = process.env.S3_BUCKET_FILES || "template-files";
const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION,
  forcePathStyle: true,
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID || "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "" },
});

for (const p of catalogue) {
  const file = path.join(SHOP, "PRIVATE-paid-downloads", p.downloadFile);
  const body = fs.readFileSync(file);
  const Key = `sticker-packs/${p.slug}.zip`;
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key, Body: body, ContentType: "application/zip" }));
  const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key }));
  console.log(`${Key}  ${(body.length / 1e6).toFixed(1)} MB  stored ${head.ContentLength === body.length ? "ok" : "SIZE MISMATCH"}`);
}
console.log(`Done. Bucket "${bucket}" must stay private.`);
