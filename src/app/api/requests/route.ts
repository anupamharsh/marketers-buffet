import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { q } from "@/lib/server/db";
import { clean, deviceId, error, guard, ipHash, readJson } from "@/lib/server/security";
import { getUser } from "@/lib/server/auth";
import { remember } from "@/lib/server/people";
import type { Kind } from "@/content/types";

const KINDS: Kind[] = ["blog", "automations", "ai-edge", "templates"];
const kindOf = (v: unknown) => (KINDS.includes(v as Kind) ? (v as Kind) : null);
const voterOf = (req: Request) => createHash("sha256").update(`vote:${deviceId(req) ?? ipHash(req)}`).digest("hex").slice(0, 32);

/** Requests Harsh has let through for one section, most votes first. */
export async function GET(req: Request) {
  const kind = kindOf(new URL(req.url).searchParams.get("kind"));
  if (!kind) return error(400, "invalid", "Bad request");
  const rows = await q<{ id: string; body: string; status: string; link: string | null; votes: number; voted: boolean }>(
    `select r.id, r.body, r.status, r.link, r.votes, exists (select 1 from mb.request_votes v where v.request_id = r.id and v.voter = $2) as voted
     from mb.requests r where r.kind = $1 and r.status in ('open','planned','done')
     order by (r.status = 'done'), r.votes desc, r.created_at desc limit 8`,
    [kind, voterOf(req)],
  );
  return NextResponse.json({ ok: true, requests: rows }, { headers: { "cache-control": "no-store" } });
}

/**
 * New request: { kind, body, name?, token, website (honeypot) }. Waits for Harsh's check.
 * Upvote:      { action: "vote", id }. One per browser.
 */
export async function POST(req: Request) {
  const b = await readJson<Record<string, unknown>>(req);
  if (!b) return error(400, "invalid", "Something broke on our end. Try again in a moment.");
  if (b.action === "vote") {
    if (typeof b.id !== "string" || !/^[0-9a-f-]{36}$/i.test(b.id)) return error(400, "invalid", "Bad request");
    const added = await q(
      `insert into mb.request_votes (request_id, voter) select id, $2 from mb.requests where id = $1 and status in ('open','planned')
       on conflict do nothing returning 1`,
      [b.id, voterOf(req)],
    );
    if (added.length) await q("update mb.requests set votes = votes + 1 where id = $1", [b.id]);
    const v = await q<{ votes: number }>("select votes from mb.requests where id = $1", [b.id]);
    return NextResponse.json({ ok: true, votes: v[0]?.votes ?? 0, voted: true });
  }
  const kind = kindOf(b.kind);
  const body = typeof b.body === "string" ? b.body.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  if (!kind) return error(400, "invalid", "Bad request");
  if (typeof b.website === "string" && b.website.trim()) return NextResponse.json({ ok: true });
  if (body.length < 3) return error(422, "invalid_body", "Write a few words so we know what you mean.");
  if ((body.match(/https?:\/\//g) || []).length > 1) return error(422, "too_many_links", "Keep it to one link, please.");
  const blocked = await guard(req, "comment", b.token);
  if (blocked) return blocked;
  const user = await getUser(req);
  await q("insert into mb.requests (kind, body, name, user_id, ip_hash) values ($1,$2,$3,$4,$5)", [kind, body, clean(b.name, 60) || null, user?.id ?? null, ipHash(req)]);
  if (user?.email) await remember({ email: user.email, source: "comment", consent: false, page: `/${kind === "blog" ? "blog" : kind}`, item: `request: ${body.slice(0, 80)}`, userId: user.id }).catch(() => {});
  return NextResponse.json({ ok: true });
}
