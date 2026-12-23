import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { MEDIA_BUCKET, removeObject } from "@/lib/server/storage";

/** The image library: everything uploaded from the dashboard. */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const rows = await q("select id, url, path, alt, size, created_at, created_by from mb.media order by created_at desc limit 300");
  return NextResponse.json({ ok: true, media: rows }, { headers: { "cache-control": "no-store" } });
}

export async function PATCH(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ id?: unknown; alt?: unknown }>(req);
  if (!b || typeof b.id !== "string" || !/^[0-9a-f-]{36}$/i.test(b.id)) return error(400, "invalid", "Bad request");
  await q("update mb.media set alt = $2 where id = $1", [b.id, typeof b.alt === "string" ? b.alt.slice(0, 200) : null]);
  return NextResponse.json({ ok: true });
}

/** Removes the file. Pages that still use it will show a broken image, so the dashboard warns first. */
export async function DELETE(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ id?: unknown }>(req);
  if (!b || typeof b.id !== "string" || !/^[0-9a-f-]{36}$/i.test(b.id)) return error(400, "invalid", "Bad request");
  const rows = await q<{ path: string }>("delete from mb.media where id = $1 returning path", [b.id]);
  if (rows[0]) await removeObject(MEDIA_BUCKET(), rows[0].path).catch(() => {});
  return NextResponse.json({ ok: true });
}
