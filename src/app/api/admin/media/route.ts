import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { MEDIA_BUCKET, headObject, removeObject } from "@/lib/server/storage";
import { addMedia, IMAGE_TYPES, KEY_RE, MAX_IMAGE } from "@/lib/server/images";

const ID = /^[0-9a-f-]{36}$/i;

/** The picture library, newest first. ?q= searches the alt text and file name. */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const term = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 60);
  const like = term ? `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const rows = await q(
    `select id, url, path, name, alt, width, height, mime, size, created_at, created_by from mb.media
     where path like 'uploads/%' and ($1::text is null or alt ilike $1 or name ilike $1)
     order by created_at desc limit 400`,
    [like],
  );
  return NextResponse.json({ ok: true, media: rows }, { headers: { "cache-control": "no-store" } });
}

/**
 * Step 3 of an upload: the file is in storage, add it to the library.
 * Body: { key, name, alt?, w?, h?, parent? } (parent: the picture a crop was made from)
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ key?: unknown; name?: unknown; alt?: unknown; w?: unknown; h?: unknown; parent?: unknown }>(req);
  const key = typeof b?.key === "string" ? b.key : "";
  if (!b || !KEY_RE.test(key)) return error(400, "invalid", "Bad request");
  const stored = await headObject(MEDIA_BUCKET(), key);
  if (!stored) return error(422, "missing", "The upload didn't arrive. Try again.");
  const mime = Object.keys(IMAGE_TYPES).find((t) => key.endsWith(`.${IMAGE_TYPES[t]}`)) ?? "image/jpeg";
  if (stored.size > MAX_IMAGE) {
    await removeObject(MEDIA_BUCKET(), key).catch(() => {});
    return error(422, "size", "Pictures can be up to 8 MB.");
  }
  const dim = (v: unknown) => (typeof v === "number" && v > 0 && v < 30000 ? Math.round(v) : null);
  const media = await addMedia({
    key,
    name: typeof b.name === "string" && b.name ? b.name : key.split("/").pop()!,
    alt: typeof b.alt === "string" ? b.alt : null,
    mime,
    size: stored.size,
    w: dim(b.w),
    h: dim(b.h),
    parent: typeof b.parent === "string" ? b.parent : null,
    by: r.staff.email,
  });
  return NextResponse.json({ ok: true, media });
}

export async function PATCH(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ id?: unknown; alt?: unknown }>(req);
  if (!b || typeof b.id !== "string" || !ID.test(b.id)) return error(400, "invalid", "Bad request");
  await q("update mb.media set alt = $2 where id = $1", [b.id, typeof b.alt === "string" ? b.alt.slice(0, 200) : null]);
  return NextResponse.json({ ok: true });
}

/** Removes the file. Pages that still use it lose the picture, so the dashboard warns first. */
export async function DELETE(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ id?: unknown }>(req);
  if (!b || typeof b.id !== "string" || !ID.test(b.id)) return error(400, "invalid", "Bad request");
  const rows = await q<{ path: string }>("delete from mb.media where id = $1 returning path", [b.id]);
  if (rows[0]) await removeObject(MEDIA_BUCKET(), rows[0].path).catch(() => {});
  return NextResponse.json({ ok: true });
}
