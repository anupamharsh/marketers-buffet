import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { ensureSeeded, KINDS, refreshSite } from "@/lib/server/content";
import type { Kind } from "@/content/types";

const csv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  // A leading = + - @ can make a spreadsheet run the cell as a formula, so prefix it.
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
};

/**
 * Admin only (subscribers, orders and calls hold customers' details).
 *   GET ?what=overview | subscribers | orders | calls | buff   [&format=csv]
 *   POST { action: "import", kind }   copies the starter content into the dashboard
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const what = u.searchParams.get("what");
  // Editors may see the content overview; customer data (subscribers, orders, calls) is admin only.
  const r = await requireStaff(req, what === "overview" ? "editor" : "admin");
  if ("res" in r) return r.res;
  const asCsv = u.searchParams.get("format") === "csv";

  const queries: Record<string, string> = {
    subscribers: "select email, source, unsubscribed, brevo_synced, created_at from mb.subscribers order by created_at desc limit 5000",
    orders: "select o.razorpay_order_id as order_id, coalesce((select string_agg(i.name, ', ' order by i.id) from mb.order_items i where i.order_id = o.id), o.template_slug) as items, o.amount / 100.0 as rupees, o.discount / 100.0 as discount, o.email, o.status, o.created_at, o.paid_at from mb.orders o order by o.created_at desc limit 2000",
    calls: "select title, name, email, start_at, status from mb.calls order by start_at desc nulls last limit 1000",
    buff: "select created_at, intent, question, path, status from mb.buff_log order by created_at desc limit 2000",
  };
  if (what && what in queries) {
    const rows = await q(queries[what]);
    if (asCsv) return new Response(csv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${what}-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
    return NextResponse.json({ ok: true, rows }, { headers: { "cache-control": "no-store" } });
  }

  if (what === "overview") {
    if (r.staff.role !== "admin") {
      const [c] = await q<{ n: string }>("select count(*)::text as n from mb.comments where status = 'pending'");
      const content = await q<{ kind: string; status: string; n: string }>("select kind, status, count(*)::text as n from mb.content group by kind, status");
      return NextResponse.json({ ok: true, stats: { pending_comments: c.n }, content, recent: [], limited: true }, { headers: { "cache-control": "no-store" } });
    }
    const [one] = await q<Record<string, string>>(`
      select
        (select count(*) from mb.comments where status = 'pending')::text as pending_comments,
        (select count(*) from mb.subscribers where not unsubscribed)::text as subscribers,
        (select count(*) from mb.subscribers where created_at > now() - interval '7 days')::text as new_subscribers,
        (select count(*) from mb.orders where status = 'paid')::text as paid_orders,
        (select coalesce(sum(amount), 0) / 100 from mb.orders where status = 'paid')::text as revenue,
        (select count(*) from mb.downloads)::text as downloads,
        (select count(*) from mb.calls where status <> 'cancelled' and start_at > now())::text as upcoming_calls,
        (select count(*) from mb.buff_log where status = 'ai' and created_at >= date_trunc('month', now()))::text as buff_month`);
    const content = await q<{ kind: string; status: string; n: string }>("select kind, status, count(*)::text as n from mb.content group by kind, status");
    const recent = await q("select o.razorpay_order_id as order_id, coalesce((select string_agg(i.name, ', ' order by i.id) from mb.order_items i where i.order_id = o.id), o.template_slug) as items, o.amount / 100 as rupees, o.email, o.paid_at from mb.orders o where o.status = 'paid' order by o.paid_at desc limit 5");
    return NextResponse.json({ ok: true, stats: one, content, recent }, { headers: { "cache-control": "no-store" } });
  }
  return error(400, "invalid", "Bad request");
}

export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ action?: unknown; kind?: unknown }>(req);
  if (b?.action === "import" && typeof b.kind === "string" && (KINDS as string[]).includes(b.kind)) {
    const n = await ensureSeeded(b.kind as Kind, r.staff.email);
    refreshSite();
    return NextResponse.json({ ok: true, imported: n });
  }
  return error(400, "invalid", "Bad request");
}
