import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { clean, error, readJson } from "@/lib/server/security";
import { getMasterclass, hasTicket } from "@/lib/server/events";

/** After a session: { slug, rating 1-5, next?, course?, note? } from a ticket holder. */
export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user?.email) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<Record<string, unknown>>(req);
  const slug = typeof b?.slug === "string" ? b.slug : "";
  const rating = Math.round(Number(b?.rating));
  if (!(await getMasterclass(slug)) || !(rating >= 1 && rating <= 5)) return error(400, "invalid", "Bad request");
  if (!(await hasTicket(slug, user))) return error(403, "not_owned", "Feedback is for people who joined.");
  await q(
    `insert into mb.mc_people (slug, email, rating, next_topic, course, note, feedback_at) values ($1, lower($2), $3, $4, $5, $6, now())
     on conflict (slug, email) do update set rating = excluded.rating, next_topic = excluded.next_topic, course = excluded.course, note = excluded.note, feedback_at = now()`,
    [slug, user.email, rating, clean(b?.next, 200) || null, clean(b?.course, 40) || null, clean(b?.note, 1000) || null],
  );
  return NextResponse.json({ ok: true });
}
