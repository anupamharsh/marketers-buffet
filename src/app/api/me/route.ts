import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error, readJson, clean } from "@/lib/server/security";
import { leaveNewsletter, onNewsletter, remember } from "@/lib/server/people";
import { WORDING } from "@/lib/sources";
import { getSearchIndex, getTemplates } from "@/lib/server/content";
import { KIND_PATH } from "@/content";
import type { Kind } from "@/content/types";

/** Everything the account page needs, in one call. */
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const [profile, bookmarks, purchases, downloads, views, sub, calls] = await Promise.all([
    q("select name, position, company, newsletter from mb.profiles where user_id = $1", [user.id]),
    q("select kind, slug, created_at from mb.bookmarks where user_id = $1 order by created_at desc", [user.id]),
    // One row per item bought. Older template orders have no item rows, so they fall back to template_slug.
    q(
      `select coalesce(i.kind, 'template') as kind, coalesce(i.slug, o.template_slug) as slug, i.name,
              coalesce(i.amount, o.amount) as amount, o.paid_at, o.razorpay_order_id
       from mb.orders o left join mb.order_items i on i.order_id = o.id
       where o.status = 'paid' and (o.user_id = $1 or lower(o.email) = lower($2))
       order by o.paid_at desc, i.id`,
      [user.id, user.email ?? ""],
    ),
    q("select template_slug, created_at from mb.downloads where user_id = $1 or lower(email) = lower($2) order by created_at desc limit 50", [user.id, user.email ?? ""]),
    q("select kind, slug, viewed_at from mb.views where user_id = $1 order by viewed_at desc limit 20", [user.id]),
    onNewsletter(user.email ?? ""),
    q("select uid, title, start_at, end_at, status from mb.calls where email = lower($1) and status <> 'cancelled' order by start_at desc limit 50", [user.email ?? ""]),
  ]);
  const p = (profile[0] as Record<string, unknown> | undefined) ?? {};
  // Titles and links come from the live content, so new and renamed items show correctly.
  const [index, templates] = await Promise.all([getSearchIndex(), getTemplates()]);
  const items: Record<string, { label: string; title: string; sub: string; href: string }> = {};
  for (const i of index) items[`${i.kind}:${i.href.slice(KIND_PATH[i.kind as Kind].length + 1)}`] = { label: i.label, title: i.title, sub: i.sub, href: i.href };
  const priceOf: Record<string, { name: string; price: number | null }> = {};
  for (const t of templates) priceOf[t.slug] = { name: t.name, price: t.price };
  return NextResponse.json({
    ok: true,
    user: { email: user.email },
    profile: { name: p.name ?? "", position: p.position ?? "", company: p.company ?? "", newsletter: sub },
    bookmarks,
    purchases,
    downloads,
    views,
    calls,
    items,
    templates: priceOf,
  });
}

/** Settings: name, position, company (used to pre-fill comments), newsletter on/off. */
export async function PUT(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<Record<string, unknown>>(req);
  if (!b) return error(400, "invalid", "Bad request");
  const newsletter = b.newsletter === true;
  await q(
    `insert into mb.profiles (user_id, name, position, company, newsletter, updated_at) values ($1,$2,$3,$4,$5, now())
     on conflict (user_id) do update set name = $2, position = $3, company = $4, newsletter = $5, updated_at = now()`,
    [user.id, clean(b.name, 60), clean(b.position, 60), clean(b.company, 60), newsletter],
  );
  if (user.email) {
    // Only a change counts: turning it on adds a "newsletter" source with the switch's words.
    const was = await onNewsletter(user.email);
    if (newsletter && !was) await remember({ email: user.email, source: "newsletter", consent: true, wording: WORDING.accountSwitch, page: "/account", userId: user.id });
    if (!newsletter && was) await leaveNewsletter(user.email);
  }
  return NextResponse.json({ ok: true });
}
