import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error, readJson } from "@/lib/server/security";
import { removeFromNewsletter } from "@/lib/server/brevo";
import { MEDIA_BUCKET, removeObject } from "@/lib/server/storage";

/**
 * Delete account. Removes the profile, picture, saved and viewed pages, comments,
 * requests, downloads, calls and the email from the list, then the sign-in itself.
 * Paid orders stay (payment records the law asks us to keep) but lose the link to the account.
 * Body: { confirm: "DELETE" }
 */
export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<{ confirm?: unknown }>(req);
  if (b?.confirm !== "DELETE") return error(422, "confirm", "Type DELETE to confirm.");
  const mail = (user.email ?? "").toLowerCase();
  const photo = await q<{ photo_path: string | null }>("select photo_path from mb.profiles where user_id = $1", [user.id]);
  if (photo[0]?.photo_path) await removeObject(MEDIA_BUCKET(), photo[0].photo_path).catch(() => {});
  await q("delete from mb.profiles where user_id = $1", [user.id]);
  await q("delete from mb.bookmarks where user_id = $1", [user.id]);
  await q("delete from mb.views where user_id = $1", [user.id]);
  await q("delete from mb.comments where user_id = $1", [user.id]);
  await q("delete from mb.requests where user_id = $1", [user.id]);
  await q("update mb.orders set user_id = null where user_id = $1", [user.id]);
  if (mail) {
    await q("delete from mb.downloads where user_id = $1 or lower(email) = $2", [user.id, mail]);
    await q("delete from mb.calls where email = $1", [mail]);
    await q("delete from mb.people where email = $1", [mail]);
    await removeFromNewsletter(mail).catch(() => false);
  }
  // The sign-in itself (Supabase Auth). Sessions and Google links go with it.
  try {
    await q("delete from auth.users where id = $1", [user.id]);
  } catch (e) {
    console.error("auth user delete failed", (e as Error).message);
    return error(500, "auth", "Your data is gone, but the sign-in couldn't be removed. Email us and we'll finish it.");
  }
  return NextResponse.json({ ok: true });
}
