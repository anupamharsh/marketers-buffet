import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { clean, error, ipHash, isEmail, readJson } from "@/lib/server/security";

/** "Want a full course on this?" { topic, level?, want?, price?, email? }. Ten a day per address. */
export async function POST(req: Request) {
  const b = await readJson<Record<string, unknown>>(req);
  const topic = clean(b?.topic, 60);
  if (!topic) return error(400, "invalid", "Bad request");
  const ip = ipHash(req);
  const [n] = await q<{ n: number }>("select count(*)::int as n from mb.rate_events where bucket = 'interest' and key = $1 and created_at > now() - interval '1 day'", [`ip:${ip}`]);
  if (n.n >= 10) return error(429, "rate_limited", "Thanks, we have your answers.");
  await q("insert into mb.rate_events (bucket, key) values ('interest', $1)", [`ip:${ip}`]);
  await q("insert into mb.interest (topic, email, level, want, price) values ($1,$2,$3,$4,$5)", [topic, isEmail(b?.email) ? String(b!.email).toLowerCase() : null, clean(b?.level, 40) || null, clean(b?.want, 300) || null, clean(b?.price, 40) || null]);
  return NextResponse.json({ ok: true });
}
