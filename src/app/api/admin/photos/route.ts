import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { MEDIA_BUCKET, removeObject } from "@/lib/server/storage";

/** Uploaded profile pictures, newest first. */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const rows = await q(
    `select p.user_id, p.photo_url, coalesce(p.display_name, p.name) as name, u.email, p.updated_at
     from mb.profiles p left join auth.users u on u.id = p.user_id where p.photo_url is not null order by p.updated_at desc limit 300`,
  );
  return NextResponse.json({ ok: true, photos: rows }, { headers: { "cache-control": "no-store" } });
}

/** Removes an unsuitable upload: the person gets their ready character back. Body: { userId } */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ userId?: unknown }>(req);
  if (typeof b?.userId !== "string" || !/^[0-9a-f-]{36}$/i.test(b.userId)) return error(400, "invalid", "Bad request");
  const old = await q<{ photo_path: string | null }>("select photo_path from mb.profiles where user_id = $1", [b.userId]);
  await q("update mb.profiles set photo_url = null, photo_path = null where user_id = $1", [b.userId]);
  if (old[0]?.photo_path) await removeObject(MEDIA_BUCKET(), old[0].photo_path).catch(() => {});
  return NextResponse.json({ ok: true });
}
