import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { guard, readJson, error, clean, ipHash } from "@/lib/server/security";
import { getUser } from "@/lib/server/auth";
import { avatarFor } from "@/lib/avatars";
import { remember } from "@/lib/server/people";
import { KIND_PATH } from "@/content";
import type { Kind } from "@/content/types";

const KINDS = new Set(["blog", "automations", "ai-edge", "templates"]);
const SLUG = /^[a-z0-9-]{1,120}$/;

/** Approved comments for one page. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const kind = u.searchParams.get("kind") || "";
  const slug = u.searchParams.get("slug") || "";
  if (!KINDS.has(kind) || !SLUG.test(slug)) return error(400, "invalid", "Bad request");
  const rows = await q<{ id: string; name: string; position: string | null; company: string | null; body: string; created_at: string; reply: string | null; user_id?: string | null; avatar?: string | null; avatar_bg?: string | null; photo_url?: string | null; face?: unknown }>(
    `select c.id, c.name, c.position, c.company, c.body, c.created_at, c.reply, c.user_id, p.avatar, p.avatar_bg, p.photo_url
     from mb.comments c left join mb.profiles p on p.user_id = c.user_id
     where c.kind = $1 and c.slug = $2 and c.status = 'approved' order by c.created_at asc limit 200`,
    [kind, slug],
  );
  // Signed-in commenters show their profile character; the account id itself is never sent.
  for (const r of rows) {
    r.face = r.user_id ? { photo: r.photo_url ?? null, avatar: r.avatar || avatarFor(r.user_id), bg: r.avatar_bg ?? null } : null;
    delete r.user_id;
    delete r.avatar;
    delete r.avatar_bg;
    delete r.photo_url;
  }
  return NextResponse.json({ ok: true, comments: rows }, { headers: { "cache-control": "public, max-age=30, s-maxage=60" } });
}

/** New comment. Every comment waits for admin approval. */
export async function POST(req: Request) {
  const b = await readJson<Record<string, unknown>>(req);
  if (!b) return error(400, "invalid", "Something broke on our end. Try again in a moment.");
  const kind = clean(b.kind, 20);
  const slug = clean(b.slug, 120);
  let name = clean(b.name, 60);
  const position = clean(b.position, 60) || null;
  const company = clean(b.company, 60) || null;
  const text = typeof b.body === "string" ? b.body.trim().slice(0, 2000) : "";
  if (!KINDS.has(kind) || !SLUG.test(slug)) return error(400, "invalid", "Bad request");
  // Honeypot filled in: pretend it worked, store nothing.
  if (typeof b.website === "string" && b.website.trim()) return NextResponse.json({ ok: true, status: "pending" });
  const user = await getUser(req);
  // Signed-in people skip the name fields: the name comes from their profile or email.
  if (!name && user) {
    const p = await q<{ name: string | null; display_name: string | null }>("select name, display_name from mb.profiles where user_id = $1", [user.id]);
    name = p[0]?.display_name?.trim() || p[0]?.name?.trim() || (user.email ?? "").split("@")[0].replace(/[._+-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 60);
  }
  if (!name) return error(422, "invalid_name", "Add your name so people know who's talking.");
  if (text.length < 2) return error(422, "invalid_body", "Write a little more so others know what you mean.");
  // Links are the main spam signal: allow at most one.
  if ((text.match(/https?:\/\//g) || []).length > 1) return error(422, "too_many_links", "Keep it to one link, please.");

  const blocked = await guard(req, "comment", b.token);
  if (blocked) return blocked;

  await q(
    `insert into mb.comments (kind, slug, name, position, company, body, user_id, ip_hash)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [kind, slug, name, position, company, text, user?.id ?? null, ipHash(req)],
  );
  // The form asks for no email; a signed-in commenter's email gets the "comment" label (never the newsletter).
  if (user?.email) {
    await remember({ email: user.email, source: "comment", consent: false, page: slug === "index" ? KIND_PATH[kind as Kind] : `${KIND_PATH[kind as Kind]}/${slug}`, item: `${kind}/${slug}`, userId: user.id }).catch(() => {});
  }
  return NextResponse.json({ ok: true, status: "pending" });
}
