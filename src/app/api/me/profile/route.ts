import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error } from "@/lib/server/security";
import { firstName } from "@/lib/avatars";

/** Light profile for the menu bar: display name and picture. */
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const r = await q<{ name: string | null; display_name: string | null; avatar: string | null; avatar_bg: string | null; photo_url: string | null }>(
    "select name, display_name, avatar, avatar_bg, photo_url from mb.profiles where user_id = $1",
    [user.id],
  );
  const p = r[0];
  return NextResponse.json(
    { ok: true, displayName: p?.display_name || firstName(p?.name || user.name, user.email), face: { photo: p?.photo_url ?? null, avatar: p?.avatar ?? null, bg: p?.avatar_bg ?? null } },
    { headers: { "cache-control": "private, no-store" } },
  );
}
