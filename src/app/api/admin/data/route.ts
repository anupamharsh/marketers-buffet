import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { ensureSeeded, KINDS, refreshSite } from "@/lib/server/content";
import type { Kind } from "@/content/types";
import { isSource } from "@/lib/sources";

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
 *   GET ?what=overview | people | people_events | orders | calls | buff   [&format=csv]
 *   people and people_events filter by &source= &agreed=yes|no &from=YYYY-MM-DD &to=YYYY-MM-DD
 *   POST { action: "import", kind }   copies the starter content into the dashboard
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const what = u.searchParams.get("what");
  // Editors may see the content overview; customer data (subscribers, orders, calls) is admin only.
  const r = await requireStaff(req, what === "overview" || what === "searches" || what === "helpful" ? "editor" : "admin");
  if ("res" in r) return r.res;
  const asCsv = u.searchParams.get("format") === "csv";

  const queries: Record<string, string> = {
    orders: "select o.invoice_no, o.coupon, o.razorpay_order_id as order_id, coalesce((select string_agg(i.name, ', ' order by i.id) from mb.order_items i where i.order_id = o.id), o.template_slug) as items, o.amount / 100.0 as rupees, o.discount / 100.0 as discount, o.email, o.status, o.created_at, o.paid_at from mb.orders o order by o.created_at desc limit 2000",
    calls: "select title, name, email, start_at, status from mb.calls order by start_at desc nulls last limit 1000",
    searches: "select q, count(*)::int as times, kind, max(created_at) as last from mb.searches where results = 0 and created_at > now() - interval '90 days' group by q, kind order by times desc, last desc limit 1000",
    buff: "select created_at, intent, question, path, status from mb.buff_log order by created_at desc limit 2000",
    helpful: "select kind, slug, count(*) filter (where yes)::int as yes, count(*) filter (where not yes)::int as no, round(100.0 * count(*) filter (where yes) / count(*))::int as share, string_agg(note, ' | ' order by created_at desc) filter (where note is not null) as notes, max(created_at) as last from mb.helpful group by kind, slug order by count(*) desc limit 1000",
  };
  if (what === "people" || what === "people_events") {
    const rows = await people(what, u.searchParams, asCsv);
    if (asCsv) return new Response(csv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${what}-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
    return NextResponse.json({ ok: true, rows }, { headers: { "cache-control": "no-store" } });
  }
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
        (select count(*) from mb.people where newsletter)::text as subscribers,
        (select count(*) from mb.people)::text as people,
        (select count(*) from mb.people where created_at > now() - interval '7 days')::text as new_subscribers,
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

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * People list (one row per email) or every sign-up (one row per source), filtered by
 * source label, "agreed to emails" (on the newsletter now) and the date of a sign-up.
 * All values go in as parameters.
 */
async function people(what: "people" | "people_events", p: URLSearchParams, asCsv: boolean) {
  const source = isSource(p.get("source")) ? p.get("source") : null;
  const agreed = p.get("agreed") === "yes" ? true : p.get("agreed") === "no" ? false : null;
  const from = DAY.test(p.get("from") || "") ? p.get("from") : null;
  const to = DAY.test(p.get("to") || "") ? p.get("to") : null;
  const args = [source, agreed, from, to];
  const match = `($1::text is null or e.source = $1) and ($3::date is null or e.created_at >= $3::date)
    and ($4::date is null or e.created_at < $4::date + 1)`;
  if (what === "people_events") {
    return q(
      `select e.created_at as date, e.email, e.source, e.page, e.item, e.consent as agreed_to_emails, e.consent_text as wording,
              e.utm ->> 'utm_source' as utm_source, e.utm ->> 'utm_medium' as utm_medium, e.utm ->> 'utm_campaign' as utm_campaign,
              e.ref, e.note, p.newsletter as on_newsletter_now
       from mb.email_sources e join mb.people p on p.email = e.email
       where ${match} and ($2::boolean is null or p.newsletter = $2)
       order by e.created_at desc limit 10000`,
      args,
    );
  }
  const labels = asCsv
    ? `(select string_agg(distinct e.source, '; ') from mb.email_sources e where e.email = p.email) as sources`
    : `array(select distinct e.source from mb.email_sources e where e.email = p.email) as labels,
       (select json_agg(json_build_object('at', e.created_at, 'source', e.source, 'page', e.page, 'item', e.item, 'consent', e.consent,
          'wording', e.consent_text, 'utm', e.utm, 'note', e.note) order by e.created_at, e.id)
        from mb.email_sources e where e.email = p.email) as events`;
  return q(
    `select p.email, p.first_source, p.latest_source, ${labels}, p.newsletter as agreed_to_emails, p.created_at as first_seen, p.updated_at as last_seen
     from mb.people p
     where ($2::boolean is null or p.newsletter = $2)
       and (($1::text is null and $3::date is null and $4::date is null)
            or exists (select 1 from mb.email_sources e where e.email = p.email and ${match}))
     order by p.created_at desc limit 5000`,
    args,
  );
}
