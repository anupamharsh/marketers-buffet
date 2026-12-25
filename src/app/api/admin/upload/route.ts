import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { FILES_BUCKET, MEDIA_BUCKET, publicMediaUrl, signedUpload } from "@/lib/server/storage";
import { checkSvg, IMAGE_TYPES, MAX_IMAGE, mediaKey, storeMedia } from "@/lib/server/images";
import { SLUG_RE } from "@/lib/server/validate";

/** Files linked from a page with the "File download" box: public, so anyone can download them. */
const DOWNLOAD_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "text/csv": "csv",
};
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
 *   { target: "image", name, type, size }        JPG, PNG or WebP up to 8 MB. Step 3: POST /api/admin/media
 *                                               adds it to the library once the file is there.
 *   { target: "svg", name, svg, alt? }           SVG text: checked here and stored by the server
 *   { target: "download", name, type, size }     public file for a "File download" box (25 MB)
 *   { target: "file", name, type, size, slug }   private template files (50 MB)
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ target?: unknown; name?: unknown; type?: unknown; size?: unknown; slug?: unknown; alt?: unknown; svg?: unknown }>(req, 2_200_000);
  const name = typeof b?.name === "string" ? b.name : "";
  if (b?.target === "svg") {
    const svg = typeof b.svg === "string" ? b.svg : "";
    if (!name || !svg) return error(400, "invalid", "Bad request");
    if (svg.length > 2_000_000) return error(422, "size", "SVGs can be up to 2 MB.");
    const check = checkSvg(svg);
    if (!check.ok) return error(422, "unsafe", check.why);
    const media = await storeMedia(Buffer.from(svg, "utf8"), "image/svg+xml", name, r.staff.email, { w: check.w, h: check.h }, typeof b.alt === "string" ? b.alt : null);
    return NextResponse.json({ ok: true, media });
  }
  const type = typeof b?.type === "string" ? b.type : "";
  const size = typeof b?.size === "number" ? b.size : 0;
  if (!b || !name || !type || size <= 0) return error(400, "invalid", "Bad request");

  if (b.target === "image") {
    const ext = IMAGE_TYPES[type];
    if (!ext || ext === "svg") return error(422, "type", "Use a JPG, PNG, WebP or SVG picture.");
    if (size > MAX_IMAGE) return error(422, "size", "Pictures can be up to 8 MB.");
    const key = mediaKey(name, ext);
    const uploadUrl = await signedUpload(MEDIA_BUCKET(), key, type);
    return NextResponse.json({ ok: true, uploadUrl, url: publicMediaUrl(key), key });
  }

  if (b.target === "download") {
    const ext = DOWNLOAD_TYPES[type];
    if (!ext) return error(422, "type", "Use a PDF, ZIP, Word, Excel, PowerPoint or CSV file.");
    if (size > 25 * 1024 * 1024) return error(422, "size", "Files for download can be up to 25 MB.");
    const key = `downloads/${randomBytes(4).toString("hex")}-${safe(name)}.${ext}`;
    const uploadUrl = await signedUpload(MEDIA_BUCKET(), key, type);
    return NextResponse.json({ ok: true, uploadUrl, url: publicMediaUrl(key), key });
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
