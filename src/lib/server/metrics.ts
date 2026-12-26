import "server-only";
import { q } from "./db";

/*
 * Dashboard numbers (round 1 "AI dashboard", built on the site's own database).
 * The system does all the maths here; the AI only picks which of these to fetch and
 * explains them (see /api/admin/dash). Totals only: no names, emails or payments.
 *
 * Google Analytics, Search Console, Google Ads, Meta, Clarity, Instagram and LinkedIn are
 * "Not connected" until their access is given; nothing here pretends to have them.
 */

export const METRICS = {
  reads: { label: "Page reads", hint: "Pages opened, counted once a day per browser (the site's own count, not Google Analytics)" },
  real_reads: { label: "Real reads", hint: "Read to 60% of the page and stayed 30 seconds or more" },
  signups: { label: "New accounts", hint: "People who made an account" },
  newsletter: { label: "Newsletter sign-ups", hint: "New emails that agreed to the newsletter" },
  people: { label: "New emails", hint: "New people from any form (newsletter, downloads, waitlists, purchases)" },
  checkouts: { label: "Checkouts started", hint: "Orders created, paid or not" },
  orders: { label: "Paid orders", hint: "Orders paid in the period" },
  revenue: { label: "Revenue", hint: "Paid orders minus refunds, before gateway fees, in rupees" },
  downloads: { label: "Free downloads", hint: "Free templates and e-books downloaded" },
  requests: { label: "Requests", hint: "New requests from the request boxes" },
  failed_searches: { label: "Searches with no results", hint: "Searches that found nothing" },
  helpful_yes: { label: "\"Did this help?\" yes", hint: "Readers who said a piece helped" },
  helpful_no: { label: "\"Did this help?\" no", hint: "Readers who said a piece didn't help" },
  seats: { label: "Masterclass seats", hint: "Masterclass tickets sold" },
} as const;
export type MetricKey = keyof typeof METRICS;
export const isMetric = (v: unknown): v is MetricKey => typeof v === "string" && v in METRICS;

export type Span = { from: string; to: string }; // dates, to is exclusive

/** The last `days` days up to today (IST), and the same length before it. */
export function spans(days: number, end = new Date()): { cur: Span; prev: Span } {
  const day = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
  const add = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const to = add(day(end), 1);
  const from = add(to, -days);
  return { cur: { from, to }, prev: { from: add(from, -days), to: from } };
}

/** Timestamps are compared in IST days. */
const ist = (col: string) => `(${col} at time zone 'Asia/Kolkata')::date`;

const SQL: Record<MetricKey, string> = {
  reads: "select coalesce(sum(n),0)::float as v from mb.reads where day >= $1 and day < $2",
  real_reads: "select coalesce(sum(n),0)::float as v from mb.scroll where bucket = 11 and day >= $1 and day < $2",
  signups: `select count(*)::float as v from auth.users where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  newsletter: `select count(distinct email)::float as v from mb.email_sources where consent and ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  people: `select count(*)::float as v from mb.people where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  checkouts: `select count(*)::float as v from mb.orders where razorpay_order_id not like 'free_%' and ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  orders: `select count(*)::float as v from mb.orders where status = 'paid' and ${ist("paid_at")} >= $1 and ${ist("paid_at")} < $2`,
  revenue: `select coalesce(sum(amount),0)::float / 100 as v from mb.orders where status = 'paid' and ${ist("paid_at")} >= $1 and ${ist("paid_at")} < $2`,
  downloads: `select ((select count(*) from mb.downloads where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2) + (select count(*) from mb.ebook_downloads where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2))::float as v`,
  requests: `select count(*)::float as v from mb.requests where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  failed_searches: `select count(*)::float as v from mb.searches where results = 0 and ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  helpful_yes: `select count(*)::float as v from mb.helpful where yes and ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  helpful_no: `select count(*)::float as v from mb.helpful where not yes and ${ist("created_at")} >= $1 and ${ist("created_at")} < $2`,
  seats: `select count(*)::float as v from mb.order_items i join mb.orders o on o.id = i.order_id where i.kind = 'masterclass' and o.status = 'paid' and ${ist("o.paid_at")} >= $1 and ${ist("o.paid_at")} < $2`,
};

export async function metric(key: MetricKey, s: Span) {
  const rows = await q<{ v: number }>(SQL[key], [s.from, s.to]).catch(() => [{ v: 0 }]);
  return Math.round((rows[0]?.v ?? 0) * 100) / 100;
}

export async function metrics(keys: MetricKey[], s: Span) {
  const out = {} as Record<MetricKey, number>;
  await Promise.all(keys.map(async (k) => (out[k] = await metric(k, s))));
  return out;
}

/** One number per day (for the chart and Trends). */
export async function daily(key: MetricKey, s: Span) {
  const sql = SQL[key].replace(/\$1/g, "d.day::date").replace(/\$2/g, "(d.day::date + 1)");
  return q<{ day: string; v: number }>(`select d.day::date::text as day, (${sql}) as v from generate_series($1::date, $2::date - 1, interval '1 day') as d(day) order by d.day`, [s.from, s.to]).catch((e) => {
    console.error("daily numbers failed", key, (e as Error).message);
    return [];
  });
}

export const change = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 100) : cur ? null : 0);

/** Everything the Overview, Funnel, Sources and Content tabs show. */
export async function overview(days: number) {
  const { cur, prev } = spans(days);
  const keys = Object.keys(METRICS) as MetricKey[];
  const [now, before, readsDay, signupsDay, revenueDay, sources, utm, top, templates, searches, helpful] = await Promise.all([
    metrics(keys, cur),
    metrics(keys, prev),
    daily("reads", cur),
    daily("signups", cur),
    daily("revenue", cur),
    q<{ source: string; n: number }>(`select source, count(*)::int as n from mb.email_sources where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2 group by source order by n desc`, [cur.from, cur.to]).catch(() => []),
    q<{ source: string; n: number }>(
      `select coalesce(utm ->> 'utm_source', '(none)') as source, count(distinct email)::int as n from mb.email_sources where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2 group by 1 order by n desc limit 12`,
      [cur.from, cur.to],
    ).catch(() => []),
    q<{ kind: string; slug: string; n: number }>("select kind, slug, sum(n)::int as n from mb.reads where day >= $1 and day < $2 group by kind, slug order by n desc limit 12", [cur.from, cur.to]).catch(() => []),
    q<{ slug: string; views: number; downloads: number; sales: number }>(
      `select s.slug,
         coalesce((select sum(n) from mb.reads r where r.kind = 'templates' and r.slug = s.slug and r.day >= $1 and r.day < $2), 0)::int as views,
         (select count(*) from mb.downloads d where d.template_slug = s.slug and ${ist("d.created_at")} >= $1 and ${ist("d.created_at")} < $2)::int as downloads,
         (select count(*) from mb.order_items i join mb.orders o on o.id = i.order_id where i.kind = 'template' and i.slug = s.slug and o.status = 'paid' and ${ist("o.paid_at")} >= $1 and ${ist("o.paid_at")} < $2)::int as sales
       from (select slug from mb.content where kind = 'templates' and status = 'published') s order by views desc`,
      [cur.from, cur.to],
    ).catch(() => []),
    q<{ q: string; n: number }>(`select q, count(*)::int as n from mb.searches where results = 0 and ${ist("created_at")} >= $1 and ${ist("created_at")} < $2 group by q order by n desc limit 10`, [cur.from, cur.to]).catch(() => []),
    q<{ kind: string; slug: string; yes: number; no: number }>(
      `select kind, slug, count(*) filter (where yes)::int as yes, count(*) filter (where not yes)::int as no from mb.helpful where ${ist("created_at")} >= $1 and ${ist("created_at")} < $2 group by kind, slug order by count(*) desc limit 12`,
      [cur.from, cur.to],
    ).catch(() => []),
  ]);
  const funnel = [
    { key: "reads", label: "Read a page", n: now.reads },
    { key: "real_reads", label: "Read it properly", n: now.real_reads },
    { key: "signups", label: "Made an account", n: now.signups },
    { key: "checkouts", label: "Started checkout", n: now.checkouts },
    { key: "orders", label: "Paid", n: now.orders },
  ];
  // The biggest leak: the step that keeps the smallest share of the one before.
  let leak: { from: string; to: string; kept: number } | null = null;
  for (let i = 1; i < funnel.length; i++) {
    const a = funnel[i - 1].n;
    if (!a) continue;
    const kept = funnel[i].n / a;
    if (!leak || kept < leak.kept) leak = { from: funnel[i - 1].label, to: funnel[i].label, kept };
  }
  return {
    span: cur,
    prevSpan: prev,
    now,
    before,
    chart: readsDay.map((d, i) => ({ day: d.day, reads: d.v, signups: signupsDay[i]?.v ?? 0, revenue: revenueDay[i]?.v ?? 0 })),
    funnel,
    leak,
    perThousand: now.reads ? Math.round((now.orders / now.reads) * 10000) / 10 : 0,
    sources,
    utm,
    top,
    templates,
    searches,
    helpful,
  };
}

/** Status of every data source: the site's own are connected; outside ones wait for access. */
export function sources() {
  const on = (v: string | undefined) => Boolean(v && v.trim());
  return [
    { name: "Site database", state: "Connected", note: "Reads, accounts, emails, orders, downloads, searches, requests" },
    { name: "Razorpay", state: on(process.env.RAZORPAY_KEY_SECRET) ? "Connected" : "Not connected", note: "Orders and refunds, live by webhook" },
    { name: "Brevo", state: on(process.env.BREVO_API_KEY) ? "Connected" : "Not connected", note: "Newsletter list and emails" },
    { name: "AI (Cloudflare)", state: on(process.env.CF_AI_TOKEN || process.env.BUFF_AI_KEY) ? "Connected" : "Not connected", note: "Explains the numbers. Never sees names or emails" },
    { name: "Google Analytics 4", state: "Not connected", note: "Needs access to the GA4 property" },
    { name: "Google Search Console", state: "Not connected", note: "Needs access to the property" },
    { name: "Google Ads", state: "Not connected", note: "Needs API access (Google approval)" },
    { name: "Meta Ads", state: "Not connected", note: "Needs a Meta Business system user" },
    { name: "Microsoft Clarity", state: "Not connected", note: "Needs the project's API token" },
    { name: "Instagram and LinkedIn", state: "Not connected", note: "Needs page access" },
  ];
}
