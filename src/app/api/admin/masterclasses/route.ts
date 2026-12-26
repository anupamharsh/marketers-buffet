import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { refreshSite } from "@/lib/server/content";
import { cleanMasterclass, ticketHolders } from "@/lib/server/events";
import { cleanSlug, ValidationError } from "@/lib/server/validate";
import type { Masterclass } from "@/content/events";

/* Masterclasses in the dashboard (owner only: tickets, revenue and payouts). */

const csv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [keys.join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\n");
};

export async function GET(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const u = new URL(req.url);
  const slug = u.searchParams.get("slug");
  if (!slug) {
    const rows = await q<{ slug: string; status: string; data: Masterclass; announced: boolean; seats: number; revenue: number }>(
      `select m.slug, m.status, m.data, m.announced,
         (select count(*) from mb.order_items i join mb.orders o on o.id = i.order_id where i.kind = 'masterclass' and i.slug = m.slug and o.status = 'paid')::int as seats,
         (select coalesce(sum(i.amount), 0) from mb.order_items i join mb.orders o on o.id = i.order_id where i.kind = 'masterclass' and i.slug = m.slug and o.status = 'paid')::int as revenue
       from mb.masterclasses m order by (m.data ->> 'startsAt') desc`,
    );
    const [w] = await q<{ n: number }>("select count(distinct email)::int as n from mb.email_sources where source = 'masterclass_waitlist'");
    const interest = await q("select topic, count(*)::int as n, count(*) filter (where price is not null)::int as priced, string_agg(distinct price, ', ') as prices from mb.interest group by topic order by n desc");
    return NextResponse.json({ ok: true, rows, waitlist: w.n, interest }, { headers: { "cache-control": "no-store" } });
  }
  const holders = await ticketHolders(slug);
  const people = await q<{ email: string; checked_in: boolean; rating: number | null; next_topic: string | null; course: string | null; note: string | null }>("select email, checked_in, rating, next_topic, course, note from mb.mc_people where slug = $1", [slug]);
  const by = Object.fromEntries(people.map((p) => [p.email, p]));
  const attendees = holders.map((h) => ({ email: h.email, paid_at: h.paid_at, paid: h.amount / 100, order: h.order_id, checked_in: by[h.email]?.checked_in ?? false, rating: by[h.email]?.rating ?? null, next_topic: by[h.email]?.next_topic ?? null, course: by[h.email]?.course ?? null, note: by[h.email]?.note ?? null }));
  if (u.searchParams.get("csv") === "1") return new Response(csv(attendees), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="attendees-${slug}.csv"` } });
  const [row] = await q<{ slug: string; status: string; data: Masterclass }>("select slug, status, data from mb.masterclasses where slug = $1", [slug]);
  if (!row) return error(404, "not_found", "Not found.");
  return NextResponse.json({ ok: true, item: { ...row.data, slug: row.slug }, status: row.status, attendees }, { headers: { "cache-control": "no-store" } });
}

/**
 * { action: "save", slug, originalSlug?, status, data } | { action: "delete", slug } |
 * { action: "checkin", slug, email, on }
 */
export async function POST(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req, 200_000);
  if (!b) return error(400, "invalid", "Bad request");
  try {
    if (b.action === "save") {
      const slug = cleanSlug(b.slug);
      const original = typeof b.originalSlug === "string" && b.originalSlug ? cleanSlug(b.originalSlug) : null;
      const data = cleanMasterclass(slug, b.data);
      const status = b.status === "published" ? "published" : "draft";
      if (original && original !== slug) {
        const [t] = await q<{ n: number }>("select count(*)::int as n from mb.order_items where kind = 'masterclass' and slug = $1", [original]);
        if (t.n) throw new ValidationError("Tickets are sold for this session, so its address can't change.");
        await q("update mb.masterclasses set slug = $2 where slug = $1", [original, slug]);
      }
      await q(
        `insert into mb.masterclasses (slug, status, data, updated_by) values ($1,$2,$3,$4)
         on conflict (slug) do update set status = excluded.status, data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
        [slug, status, JSON.stringify(data), r.staff.email],
      );
      refreshSite();
      return NextResponse.json({ ok: true, slug });
    }
    if (b.action === "delete") {
      const slug = cleanSlug(b.slug);
      const [t] = await q<{ n: number }>("select count(*)::int as n from mb.order_items where kind = 'masterclass' and slug = $1", [slug]);
      if (t.n) throw new ValidationError("Tickets are sold for this session. Mark it cancelled instead, and refund in Razorpay.");
      await q("delete from mb.masterclasses where slug = $1", [slug]);
      refreshSite();
      return NextResponse.json({ ok: true });
    }
    if (b.action === "checkin") {
      const slug = cleanSlug(b.slug);
      const email = typeof b.email === "string" ? b.email.toLowerCase().slice(0, 254) : "";
      await q("insert into mb.mc_people (slug, email, checked_in) values ($1,$2,$3) on conflict (slug, email) do update set checked_in = excluded.checked_in", [slug, email, b.on === true]);
      return NextResponse.json({ ok: true });
    }
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    throw e;
  }
  return error(400, "invalid", "Bad request");
}
