import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error, readJson, clean } from "@/lib/server/security";
import { leaveNewsletter, onNewsletter, remember } from "@/lib/server/people";
import { cleanHref } from "@/lib/server/doc-clean";
import { WORDING } from "@/lib/sources";
import { AVATARS, AVATAR_BGS, firstName } from "@/lib/avatars";
import { getSearchIndex, getTemplates } from "@/lib/server/content";
import { KIND_PATH } from "@/content";
import type { Kind } from "@/content/types";
import { getEbooks, getMasterclasses, recordingOpen, toPublicMc } from "@/lib/server/events";
import { endOf, JOIN_EARLY_MIN, mcState } from "@/content/events";

type P = { name: string | null; display_name: string | null; position: string | null; company: string | null; city: string | null; links: Record<string, string> | null; avatar: string | null; avatar_bg: string | null; photo_url: string | null };
const LINK_KEYS = ["website", "linkedin", "instagram", "x"] as const;

/** Everything the account page needs, in one call. */
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const mail = user.email ?? "";
  const [profile, bookmarks, purchases, downloads, views, sub, calls, comments, requests] = await Promise.all([
    q<P>("select name, display_name, position, company, city, links, avatar, avatar_bg, photo_url from mb.profiles where user_id = $1", [user.id]),
    q("select kind, slug, created_at from mb.bookmarks where user_id = $1 order by created_at desc", [user.id]),
    // One row per item bought. Older template orders have no item rows, so they fall back to template_slug.
    q(
      `select coalesce(i.kind, 'template') as kind, coalesce(i.slug, o.template_slug) as slug, i.name,
              coalesce(i.amount, o.amount) as amount, o.paid_at, o.razorpay_order_id
       from mb.orders o left join mb.order_items i on i.order_id = o.id
       where o.status = 'paid' and (o.user_id = $1 or lower(o.email) = lower($2))
       order by o.paid_at desc, i.id`,
      [user.id, mail],
    ),
    q("select template_slug, created_at from mb.downloads where user_id = $1 or lower(email) = lower($2) order by created_at desc limit 50", [user.id, mail]),
    q("select kind, slug, viewed_at from mb.views where user_id = $1 order by viewed_at desc limit 20", [user.id]),
    onNewsletter(mail),
    q("select uid, title, start_at, end_at, status, join_url from mb.calls where email = lower($1) and status <> 'cancelled' order by start_at desc limit 50", [mail]),
    q("select id, kind, slug, body, status, reply, reply_at, created_at from mb.comments where user_id = $1 order by created_at desc limit 50", [user.id]),
    q("select id, kind, body, status, link, votes, created_at from mb.requests where user_id = $1 order by created_at desc limit 50", [user.id]),
  ]);
  const p: Partial<P> = profile[0] ?? {};
  // Titles and links come from the live content, so new and renamed items show correctly.
  const [index, templates] = await Promise.all([getSearchIndex(), getTemplates()]);
  const items: Record<string, { label: string; title: string; sub: string; href: string }> = {};
  for (const i of index) items[`${i.kind}:${i.href.slice(KIND_PATH[i.kind as Kind].length + 1)}`] = { label: i.label, title: i.title, sub: i.sub, href: i.href };
  const priceOf: Record<string, { name: string; price: number | null }> = {};
  for (const t of templates) priceOf[t.slug] = { name: t.name, price: t.price };
  const name = p.name || user.name || "";
  // Masterclass seats: the join link from 15 minutes before; the recording while it's open.
  const now = Date.now();
  const mcs = await getMasterclasses();
  const seats = new Set(purchases.filter((x) => (x as { kind: string }).kind === "masterclass").map((x) => (x as { slug: string }).slug));
  const fb = seats.size ? await q<{ slug: string }>("select slug from mb.mc_people where email = lower($1) and feedback_at is not null", [mail]) : [];
  const classes = mcs
    .filter((m) => seats.has(m.slug))
    .map((m) => ({
      ...toPublicMc(m),
      state: mcState(m, null, now),
      join: m.meeting && now >= Date.parse(m.startsAt) - JOIN_EARLY_MIN * 60_000 && now < endOf(m) ? m.meeting : null,
      recording: recordingOpen(m, now) ? m.recording : null,
      feedback: fb.some((f) => f.slug === m.slug),
    }));
  const books = await getEbooks();
  const freeBooks = await q<{ slug: string; created_at: string }>("select slug, max(created_at)::text as created_at from mb.ebook_downloads where user_id = $1 or lower(email) = lower($2) group by slug", [user.id, mail]);
  const ebooks = Object.fromEntries(books.map((e) => [e.slug, { title: e.title, free: freeBooks.some((f) => f.slug === e.slug) }]));
  return NextResponse.json({
    ok: true,
    user: { id: user.id, email: user.email, createdAt: user.createdAt ?? null, providers: user.providers ?? [] },
    profile: {
      name,
      displayName: p.display_name || firstName(name, user.email),
      position: p.position ?? "",
      company: p.company ?? "",
      city: p.city ?? "",
      links: p.links ?? {},
      avatar: p.avatar ?? null,
      avatarBg: p.avatar_bg ?? null,
      photo: p.photo_url ?? null,
      newsletter: sub,
    },
    bookmarks,
    purchases,
    downloads,
    views,
    calls,
    comments,
    requests,
    items,
    templates: priceOf,
    classes,
    ebooks,
  });
}

/**
 * Profile and settings. Only the fields sent are changed.
 * { name, displayName, position, company, city, links: { website, linkedin, instagram, x }, avatar, avatarBg, newsletter }
 */
export async function PUT(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<Record<string, unknown>>(req);
  if (!b) return error(400, "invalid", "Bad request");
  const set: Record<string, unknown> = {};
  if ("name" in b) set.name = clean(b.name, 60) || null;
  if ("displayName" in b) set.display_name = clean(b.displayName, 40) || null;
  if ("position" in b) set.position = clean(b.position, 60) || null;
  if ("company" in b) set.company = clean(b.company, 60) || null;
  if ("city" in b) set.city = clean(b.city, 60) || null;
  if ("links" in b) {
    const raw = (typeof b.links === "object" && b.links) || {};
    const links: Record<string, string> = {};
    for (const k of LINK_KEYS) {
      const v = clean((raw as Record<string, unknown>)[k], 200);
      if (!v) continue;
      const href = cleanHref(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      if (!href || !href.startsWith("https://")) return error(422, "link", `That ${k} link doesn't look right.`);
      links[k] = href;
    }
    set.links = JSON.stringify(links);
  }
  if ("avatar" in b) set.avatar = typeof b.avatar === "string" && AVATARS.includes(b.avatar) ? b.avatar : null;
  if ("avatarBg" in b) set.avatar_bg = typeof b.avatarBg === "string" && b.avatarBg in AVATAR_BGS ? b.avatarBg : null;
  const cols = Object.keys(set);
  if (cols.length) {
    await q(
      `insert into mb.profiles (user_id, ${cols.join(", ")}, updated_at) values ($1, ${cols.map((_, i) => `$${i + 2}`).join(", ")}, now())
       on conflict (user_id) do update set ${cols.map((c, i) => `${c} = $${i + 2}`).join(", ")}, updated_at = now()`,
      [user.id, ...cols.map((c) => set[c])],
    );
  }
  if (typeof b.newsletter === "boolean" && user.email) {
    // Only a change counts: turning it on adds a "newsletter" source with the switch's words.
    const was = await onNewsletter(user.email);
    if (b.newsletter && !was) await remember({ email: user.email, source: "newsletter", consent: true, wording: WORDING.accountSwitch, page: "/account", userId: user.id });
    if (!b.newsletter && was) await leaveNewsletter(user.email);
    await q("update mb.profiles set newsletter = $2 where user_id = $1", [user.id, b.newsletter]);
  }
  return NextResponse.json({ ok: true });
}
