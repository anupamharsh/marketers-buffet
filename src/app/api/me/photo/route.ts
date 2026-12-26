import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error, readJson } from "@/lib/server/security";
import { headObject, MEDIA_BUCKET, publicMediaUrl, removeObject, signedUpload } from "@/lib/server/storage";

const MAX = 5 * 1024 * 1024;

/**
 * Own profile picture (round 2): the browser crops it to a 512 × 512 circle and sends WebP.
 *   POST { step: "start", size }   signed upload link for avatars/<random>.webp
 *   POST { step: "done", key }     checks the file and puts it on the profile
 *   DELETE                         back to a ready character
 */
export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<{ step?: unknown; size?: unknown; key?: unknown }>(req);
  if (b?.step === "start") {
    const size = typeof b.size === "number" ? b.size : 0;
    if (size <= 0 || size > MAX) return error(422, "size", "Pictures can be up to 5 MB.");
    const key = `avatars/${randomBytes(12).toString("hex")}.webp`;
    return NextResponse.json({ ok: true, key, uploadUrl: await signedUpload(MEDIA_BUCKET(), key, "image/webp") });
  }
  if (b?.step === "done" && typeof b.key === "string" && /^avatars\/[0-9a-f]{24}\.webp$/.test(b.key)) {
    const stored = await headObject(MEDIA_BUCKET(), b.key);
    if (!stored || stored.size > MAX) return error(422, "missing", "The upload didn't arrive. Try again.");
    const old = await q<{ photo_path: string | null }>("select photo_path from mb.profiles where user_id = $1", [user.id]);
    const url = publicMediaUrl(b.key);
    await q(
      `insert into mb.profiles (user_id, photo_url, photo_path, updated_at) values ($1,$2,$3, now())
       on conflict (user_id) do update set photo_url = $2, photo_path = $3, updated_at = now()`,
      [user.id, url, b.key],
    );
    if (old[0]?.photo_path && old[0].photo_path !== b.key) await removeObject(MEDIA_BUCKET(), old[0].photo_path).catch(() => {});
    return NextResponse.json({ ok: true, photo: url });
  }
  return error(400, "invalid", "Bad request");
}

export async function DELETE(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const old = await q<{ photo_path: string | null }>("select photo_path from mb.profiles where user_id = $1", [user.id]);
  await q("update mb.profiles set photo_url = null, photo_path = null, updated_at = now() where user_id = $1", [user.id]);
  if (old[0]?.photo_path) await removeObject(MEDIA_BUCKET(), old[0].photo_path).catch(() => {});
  return NextResponse.json({ ok: true });
}
