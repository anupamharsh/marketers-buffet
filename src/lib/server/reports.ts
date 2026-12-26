import "server-only";
import { q } from "./db";
import { sendEmail } from "./brevo";
import { callAI, aiConfigured } from "./buff";
import { esc, letter, ownerEmail, siteUrl } from "./mail";
import { change, METRICS, metrics, spans, type MetricKey } from "./metrics";
import { getMasterclasses, ticketHolders } from "./events";
import { endOf, whenIST } from "@/content/events";

/*
 * Emails the site sends by itself (pinged every hour by cron-job.org, /api/cron/hourly):
 * masterclass reminders, the waitlist note, one "try again" after an unpaid checkout,
 * drop alerts and the Monday summary for Harsh.
 */

const once = async (key: string) => (await q("insert into mb.alerts (key) values ($1) on conflict do nothing returning key", [key])).length > 0;
const sentTo = async (slug: string, what: string, email: string) => (await q("insert into mb.mc_sent (slug, what, email) values ($1,$2,lower($3)) on conflict do nothing returning slug", [slug, what, email])).length > 0;
const istHour = () => new Date(Date.now() + 5.5 * 3600_000).getUTCHours();
const istDay = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

/** 24 hours and 1 hour before, and after the session. */
export async function masterclassReminders() {
  const site = siteUrl();
  const now = Date.now();
  let sent = 0;
  for (const m of await getMasterclasses()) {
    if (m.cancelled) continue;
    const start = Date.parse(m.startsAt);
    const what = start - now > 22 * 3600_000 && start - now <= 25 * 3600_000 ? "24h" : start - now > 0 && start - now <= 75 * 60_000 ? "1h" : now >= endOf(m) + 3600_000 && now < endOf(m) + 48 * 3600_000 ? "after" : null;
    if (!what) continue;
    for (const t of await ticketHolders(m.slug)) {
      if (!(await sentTo(m.slug, what, t.email))) continue;
      const body =
        what === "24h"
          ? `<p>Tomorrow: <strong>${esc(m.title)}</strong> with ${esc(m.guest.name)}, ${esc(whenIST(m.startsAt))}.</p><p>The join link appears in your account 15 minutes before the start. Bring one question.</p>`
          : what === "1h"
            ? `<p><strong>${esc(m.title)}</strong> starts in about an hour, ${esc(whenIST(m.startsAt))}.</p>${m.meeting ? `<p>Your join link: <a href="${esc(m.meeting)}">${esc(m.meeting)}</a>. Please don't share it.</p>` : "<p>The join link is in your account 15 minutes before the start.</p>"}`
            : `<p>Thanks for joining <strong>${esc(m.title)}</strong>.</p><p>${m.recording ? "The recording is in your account." : "The recording will be in your account soon."}${m.slidesKey ? " So are the slides." : ""} Your certificate is there too.</p><p>One minute of feedback helps choose the next session.</p>`;
      const ok = await sendEmail(t.email, what === "24h" ? `Tomorrow: ${m.title}` : what === "1h" ? `Starting soon: ${m.title}` : `Recording and feedback: ${m.title}`, letter(body, { label: what === "after" ? "Open your account" : "See your seat", href: `${site}/account?tab=calls` }));
      if (!ok) await q("delete from mb.mc_sent where slug = $1 and what = $2 and email = lower($3)", [m.slug, what, t.email]);
      else sent++;
    }
  }
  return sent;
}

/** A new session is open: one email to the waitlist, a few at a time (Brevo's free plan sends 300 a day). */
export async function waitlistNotes(batch = 40) {
  const site = siteUrl();
  const rows = await q<{ slug: string }>("select slug from mb.masterclasses where status = 'published' and not announced");
  let sent = 0;
  for (const { slug } of rows) {
    const m = (await getMasterclasses()).find((x) => x.slug === slug);
    if (!m || m.cancelled || Date.parse(m.startsAt) < Date.now() + 24 * 3600_000) {
      await q("update mb.masterclasses set announced = true where slug = $1", [slug]);
      continue;
    }
    const people = await q<{ email: string }>(
      `select distinct e.email from mb.email_sources e
       where e.source = 'masterclass_waitlist' and not exists (select 1 from mb.mc_sent s where s.slug = $1 and s.what = 'waitlist' and s.email = e.email)
       limit $2`,
      [slug, batch - sent],
    );
    if (!people.length) {
      await q("update mb.masterclasses set announced = true where slug = $1", [slug]);
      continue;
    }
    for (const p of people) {
      await sentTo(slug, "waitlist", p.email);
      const ok = await sendEmail(p.email, `It's open: ${m.title}`, letter(`<p>You asked to hear first. The masterclass is open:</p><p><strong>${esc(m.title)}</strong> with ${esc(m.guest.name)}, ${esc(whenIST(m.startsAt))}.</p>`, { label: "See the session", href: `${site}/masterclasses/${slug}` }));
      if (ok) sent++;
    }
    if (sent >= batch) break;
  }
  return sent;
}

const ITEM_PATH: Record<string, string> = { template: "/templates", sticker_pack: "/stickers", masterclass: "/masterclasses", ebook: "/masterclasses/ebooks" };

/** One reminder, two hours after a checkout that wasn't paid (functional spec). */
export async function unpaidReminders() {
  const site = siteUrl();
  const rows = await q<{ id: string; email: string; kind: string; slug: string; name: string }>(
    `select o.id, o.email, i.kind, i.slug, i.name from mb.orders o
     join lateral (select kind, slug, name from mb.order_items where order_id = o.id order by id limit 1) i on true
     where o.status in ('created','failed') and not o.reminded and o.email is not null
       and o.created_at < now() - interval '2 hours' and o.created_at > now() - interval '26 hours'
       and not exists (select 1 from mb.orders p where lower(p.email) = lower(o.email) and p.status = 'paid' and p.created_at > o.created_at)
     limit 30`,
  );
  let sent = 0;
  for (const r of rows) {
    await q("update mb.orders set reminded = true where id = $1", [r.id]);
    const ok = await sendEmail(r.email, "Your order didn't go through", letter(`<p>Your payment for <strong>${esc(r.name)}</strong> didn't finish, so nothing was charged.</p><p>If you still want it, you can try again here.</p>`, { label: "Try again", href: `${site}${ITEM_PATH[r.kind] ?? ""}/${r.slug}` }));
    if (ok) sent++;
  }
  return sent;
}

/** Sign-ups or revenue 30% under the usual for that weekday (average of the last 4). Checked once a day. */
export async function dropAlerts() {
  const to = ownerEmail();
  if (!to || istHour() < 10) return 0;
  const yesterday = new Date(Date.parse(`${istDay()}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  if (!(await once(`alerts:${yesterday}`))) return 0;
  const day = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
  const lines: string[] = [];
  for (const [key, min] of [["signups", 3], ["revenue", 300]] as [MetricKey, number][]) {
    const y = (await metrics([key], { from: yesterday, to: day(yesterday, -1) }))[key];
    let sum = 0;
    for (let w = 1; w <= 4; w++) sum += (await metrics([key], { from: day(yesterday, 7 * w), to: day(yesterday, 7 * w - 1) }))[key];
    const usual = sum / 4;
    if (usual >= min && y < usual * 0.7) lines.push(`<li>${esc(METRICS[key].label)}: ${key === "revenue" ? `₹${y}` : y} yesterday, against about ${key === "revenue" ? `₹${Math.round(usual)}` : Math.round(usual)} on a usual ${new Date(`${yesterday}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long" })}.</li>`);
  }
  if (!lines.length) return 0;
  await sendEmail(to, "Heads up: a number dropped yesterday", letter(`<p>Compared with the last four weeks:</p><ul>${lines.join("")}</ul><p>One day can be noise. Check the dashboard before changing anything.</p>`, { label: "Open the dashboard", href: `${siteUrl()}/admin?tab=numbers` }));
  return 1;
}

const WEEK_KEYS: MetricKey[] = ["reads", "real_reads", "signups", "newsletter", "orders", "revenue", "downloads", "requests", "failed_searches"];

/** The Monday summary: visits, sign-ups, sales, new requests and failed searches, and what to do. */
export async function weeklyReport(force = false) {
  const to = ownerEmail();
  if (!to) return 0;
  if (!force) {
    const ist = new Date(Date.now() + 5.5 * 3600_000);
    if (ist.getUTCDay() !== 1 || istHour() < 9) return 0;
    if (!(await once(`weekly:${istDay()}`))) return 0;
  }
  const { cur, prev } = spans(7);
  const [now, before] = await Promise.all([metrics(WEEK_KEYS, cur), metrics(WEEK_KEYS, prev)]);
  const reqs = await q<{ body: string; votes: number }>("select body, votes from mb.requests where created_at > now() - interval '7 days' and status <> 'rejected' order by votes desc, created_at desc limit 5");
  const fails = await q<{ q: string; n: number }>("select q, count(*)::int as n from mb.searches where results = 0 and created_at > now() - interval '7 days' group by q order by n desc limit 5");
  const fmt = (k: MetricKey, v: number) => (k === "revenue" ? `₹${v.toLocaleString("en-IN")}` : v.toLocaleString("en-IN"));
  const rows = WEEK_KEYS.map((k) => {
    const c = change(now[k], before[k]);
    return `<tr><td style="padding:6px 12px 6px 0">${esc(METRICS[k].label)}</td><td style="padding:6px 12px;font-weight:700">${fmt(k, now[k])}</td><td style="padding:6px 0;color:#4a3f73">${c === null ? "new" : `${c > 0 ? "+" : ""}${c}%`} vs the week before</td></tr>`;
  }).join("");
  let notes = "";
  if (aiConfigured()) {
    const facts = WEEK_KEYS.map((k) => `${METRICS[k].label}: ${now[k]} (week before: ${before[k]})`).join("\n");
    const r = await callAI(
      [
        {
          role: "system",
          content:
            "You write a short Monday note for the owner of a marketing blog and template shop. Use only the numbers given. Say what changed, why it matters, then exactly three suggested actions as a numbered list. Under 30 sign-ups or orders, call the result early. Say 'happened at the same time', never claim a cause. Plain words, no jargon, under 120 words.",
        },
        { role: "user", content: `Last 7 days vs the 7 before:\n${facts}\nTop requests: ${reqs.map((x) => x.body.slice(0, 80)).join(" | ") || "none"}\nSearches that found nothing: ${fails.map((x) => x.q).join(", ") || "none"}` },
      ],
      { maxTokens: 320, temperature: 0.3 },
    ).catch(() => null);
    if (r?.text) notes = `<h3 style="margin:24px 0 8px">What changed, and three things to do</h3><p style="white-space:pre-line">${esc(r.text)}</p><p style="font-size:13px;color:#4a3f73">Written by the AI from the numbers above. Check before acting.</p>`;
  }
  const html = letter(
    `<h2 style="margin:0 0 4px">Your week on Marketers Buffet</h2><p style="margin:0 0 16px;color:#4a3f73">${cur.from} to ${new Date(Date.parse(`${cur.to}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)}</p>
     <table style="border-collapse:collapse">${rows}</table>
     <p style="font-size:13px;color:#4a3f73">Page reads are the site's own count. Google Analytics and ads aren't connected yet.</p>
     ${reqs.length ? `<h3 style="margin:24px 0 8px">New requests</h3><ul>${reqs.map((r) => `<li>${esc(r.body.slice(0, 160))}${r.votes > 1 ? ` (${r.votes} votes)` : ""}</li>`).join("")}</ul>` : ""}
     ${fails.length ? `<h3 style="margin:24px 0 8px">Searches that found nothing</h3><ul>${fails.map((f) => `<li>${esc(f.q)}${f.n > 1 ? ` (${f.n} times)` : ""}</li>`).join("")}</ul>` : ""}
     ${notes}`,
    { label: "Open the dashboard", href: `${siteUrl()}/admin?tab=numbers` },
  );
  return (await sendEmail(to, "Your week on Marketers Buffet", html)) ? 1 : 0;
}
