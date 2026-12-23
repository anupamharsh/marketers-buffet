import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { FILES_BUCKET, MEDIA_BUCKET, publicMediaUrl, signedUpload } from "@/lib/server/storage";
import { SLUG_RE } from "@/lib/server/validate";

const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const FILE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "text/csv": "csv",
  "text/plain": "txt",
  "text/markdown": "md",
  "image/png": "png",
  "image/jpeg": "jpg",
};
const safe = (name: string) => name.replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "file";

/**
 * Step 1 of an upload: check the file's type and size, then hand back a short-lived
 * signed URL. The browser sends the file straight to storage (step 2).
 *   { target: "image", name, type, size, alt? }            public images (10 MB)
 *   { target: "file", name, type, size, slug }             private template files (50 MB)
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ target?: unknown; name?: unknown; type?: unknown; size?: unknown; slug?: unknown; alt?: unknown }>(req);
  const name = typeof b?.name === "string" ? b.name : "";
  const type = typeof b?.type === "string" ? b.type : "";
  const size = typeof b?.size === "number" ? b.size : 0;
  if (!b || !name || !type || size <= 0) return error(400, "invalid", "Bad request");

  if (b.target === "image") {
    const ext = IMAGE_TYPES[type];
    if (!ext) return error(422, "type", "Use a PNG, JPG, WebP, GIF or AVIF image.");
    if (size > 10 * 1024 * 1024) return error(422, "size", "Images can be up to 10 MB.");
    const d = new Date();
    const key = `uploads/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${randomBytes(4).toString("hex")}-${safe(name)}.${ext}`;
    const uploadUrl = await signedUpload(MEDIA_BUCKET(), key, type);
    const url = publicMediaUrl(key);
    await q("insert into mb.media (path, url, alt, mime, size, created_by) values ($1,$2,$3,$4,$5,$6)", [key, url, typeof b.alt === "string" ? b.alt.slice(0, 200) : null, type, size, r.staff.email]);
    return NextResponse.json({ ok: true, uploadUrl, url, key });
  }

  if (b.target === "file") {
    const ext = FILE_TYPES[type];
    if (!ext) return error(422, "type", "Use a PDF, ZIP, Word, Excel, PowerPoint, CSV, text or image file.");
    if (size > 50 * 1024 * 1024) return error(422, "size", "Template files can be up to 50 MB.");
    const slug = typeof b.slug === "string" ? b.slug : "";
    if (!SLUG_RE.test(slug)) return error(422, "slug", "Save the template with an address first, then upload its files.");
    const key = `${slug}/${safe(name)}.${ext}`;
    const uploadUrl = await signedUpload(FILES_BUCKET(), key, type);
    return NextResponse.json({ ok: true, uploadUrl, key });
  }
  return error(400, "invalid", "Bad request");
}
