import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error, readJson } from "@/lib/server/security";
import { cleanAnswers } from "@/content/for-you";

/*
 * For you answers of a signed-in person (HANDOFF.md "Privacy"): saved on the profile,
 * deleted straight away by "Forget my answers". The free-text line is dropped after
 * 90 days (cleanAnswers on every read, and the daily cron).
 */
const noStore = { headers: { "cache-control": "no-store" } };

export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const [p, views] = await Promise.all([
    q<{ for_you: unknown; for_you_asked: boolean }>("select for_you, for_you_asked from mb.profiles where user_id = $1", [user.id]),
    q<{ kind: string; slug: string }>("select kind, slug from mb.views where user_id = $1", [user.id]),
  ]);
  return NextResponse.json(
    { ok: true, answers: cleanAnswers(p[0]?.for_you), asked: p[0]?.for_you_asked ?? false, done: views.map((v) => `${v.kind}:${v.slug}`) },
    noStore,
  );
}

/** Save answers: { answers }. Or mark the after-sign-up prompt as shown: { asked: true }. */
export async function PUT(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<{ answers?: unknown; asked?: unknown }>(req, 4096);
  if (!b) return error(400, "invalid", "Bad request");
  if (b.asked === true && b.answers === undefined) {
    await q(
      "insert into mb.profiles (user_id, for_you_asked) values ($1, true) on conflict (user_id) do update set for_you_asked = true",
      [user.id],
    );
    return NextResponse.json({ ok: true }, noStore);
  }
  const answers = cleanAnswers(b.answers);
  if (!answers) return error(422, "invalid", "Those answers didn't come through. Try again.");
  await q(
    `insert into mb.profiles (user_id, for_you, for_you_asked, updated_at) values ($1, $2, true, now())
     on conflict (user_id) do update set for_you = $2, for_you_asked = true, updated_at = now()`,
    [user.id, JSON.stringify(answers)],
  );
  return NextResponse.json({ ok: true, answers }, noStore);
}

/** Forget my answers. */
export async function DELETE(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  await q("update mb.profiles set for_you = null, updated_at = now() where user_id = $1", [user.id]);
  return NextResponse.json({ ok: true }, noStore);
}
