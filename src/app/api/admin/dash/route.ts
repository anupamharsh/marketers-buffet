import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { aiConfigured, callAI } from "@/lib/server/buff";
import { change, daily, isMetric, METRICS, metrics, overview, sources, spans, type MetricKey } from "@/lib/server/metrics";
import { weeklyReport } from "@/lib/server/reports";

/*
 * The dashboard's numbers, questions to the AI, and the plan (round 1 "AI dashboard").
 * Owner only: it shows revenue. The AI never does maths and never sees names: the
 * server picks and computes the numbers, the AI only explains them.
 */

const DAYS = [7, 28, 90];
const days = (v: unknown) => (DAYS.includes(Number(v)) ? Number(v) : 28);
const CAP = () => Number(process.env.DASH_AI_MONTHLY || 200);

export async function GET(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const u = new URL(req.url);
  const what = u.searchParams.get("what") || "overview";
  const d = days(u.searchParams.get("days"));
  if (what === "overview") return NextResponse.json({ ok: true, days: d, ...(await overview(d)), feeds: sources(), metrics: METRICS, ai: aiConfigured() }, { headers: { "cache-control": "no-store" } });
  if (what === "trend") {
    const m = u.searchParams.get("metric");
    if (!isMetric(m)) return error(400, "invalid", "Bad request");
    const { cur, prev } = spans(d);
    const [a, b] = await Promise.all([daily(m, cur), daily(m, prev)]);
    const rows = a.map((x, i) => ({ day: x.day, value: x.v, before: b[i]?.v ?? 0 }));
    if (u.searchParams.get("csv") === "1") {
      const csv = ["day,value,same day the period before", ...rows.map((x) => `${x.day},${x.value},${x.before}`)].join("\n");
      return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${m}-${d}-days.csv"` } });
    }
    return NextResponse.json({ ok: true, rows });
  }
  if (what === "plan") {
    const rows = await q<{ id: string; title: string; reason: string | null; effort: string | null; status: string; metric: string | null; check_on: string | null; created_at: string }>(
      "select id, title, reason, effort, status, metric, check_on::text, created_at from mb.plan order by status, check_on nulls last, created_at desc",
    );
    // At the check date: the number for 14 days before the item, and 14 days up to the check date.
    const today = new Date().toISOString().slice(0, 10);
    const out = await Promise.all(
      rows.map(async (p) => {
        if (!p.metric || !isMetric(p.metric) || !p.check_on || p.check_on > today) return p;
        const made = new Date(p.created_at).toISOString().slice(0, 10);
        const back = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
        const [b, a] = await Promise.all([metrics([p.metric], { from: back(made, 14), to: made }), metrics([p.metric], { from: back(p.check_on, 14), to: p.check_on })]);
        return { ...p, before: b[p.metric], after: a[p.metric] };
      }),
    );
    return NextResponse.json({ ok: true, plan: out });
  }
  if (what === "asked") {
    const rows = await q("select id, question, days, answer, thumbs, created_at from mb.ai_log order by created_at desc limit 50");
    return NextResponse.json({ ok: true, rows });
  }
  return error(400, "invalid", "Bad request");
}

const pickPrompt = `You choose which site numbers answer a question. Reply with JSON only, like {"metrics":["signups","orders"],"days":28,"extra":["sources"]}.
metrics: any of ${Object.keys(METRICS).join(", ")}.
days: 7, 28 or 90 (what the question asks; 28 if unclear).
extra: any of "sources" (where emails came from, by form and campaign), "funnel" (read to paid), "top" (most read pages), "helpful" (Did this help? answers), "searches" (searches with no results), "requests" (what readers asked for), "templates" (views, downloads and sales per template).`;

const answerPrompt = `You explain a website's numbers to its owner, a marketer. Rules:
1. Use only the numbers given. Never calculate new numbers yourself beyond simple comparisons already shown.
2. Name each number you use, its period and its source ("site database").
3. If a number is under 30 sign-ups or orders, call it early. If data is missing or not connected (Google Analytics, ads), say so.
4. Never claim a cause: say "happened at the same time" unless a test proves it.
5. Suggest; never say you changed anything.
6. Plain words, short sentences, under 140 words. End with up to three suggested actions if the question asks what to do.`;

export async function POST(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req, 8000);
  if (!b) return error(400, "invalid", "Bad request");
  switch (b.action) {
    case "ask": {
      const question = typeof b.question === "string" ? b.question.replace(/\s+/g, " ").trim().slice(0, 300) : "";
      if (question.length < 4) return error(422, "invalid", "Ask a question in a few words.");
      if (!aiConfigured()) return error(503, "no_ai", "The AI isn't connected. The numbers on the tabs still work.");
      const [used] = await q<{ n: number }>("select count(*)::int as n from mb.ai_log where created_at >= date_trunc('month', now())");
      if (used.n >= CAP()) return error(429, "capped", `This month's limit of ${CAP()} questions is used up. It resets on the 1st.`);
      // Same question and period today: the saved answer.
      const cached = await q<{ id: number; answer: string; facts: unknown; days: number }>("select id, answer, facts, days from mb.ai_log where lower(question) = lower($1) and created_at > now() - interval '1 day' and answer is not null order by created_at desc limit 1", [question]);
      if (cached[0]) return NextResponse.json({ ok: true, id: cached[0].id, answer: cached[0].answer, facts: cached[0].facts, days: cached[0].days, cached: true });

      let pick: { metrics: MetricKey[]; days: number; extra: string[] } = { metrics: ["reads", "signups", "orders", "revenue"], days: days(b.days), extra: ["funnel"] };
      const p = await callAI([{ role: "system", content: pickPrompt }, { role: "user", content: question }], { maxTokens: 120, temperature: 0 });
      try {
        const j = JSON.parse((p?.text ?? "").replace(/^[^{]*/, "").replace(/[^}]*$/, ""));
        const ms = (Array.isArray(j.metrics) ? j.metrics : []).filter(isMetric).slice(0, 8);
        if (ms.length) pick = { metrics: ms, days: days(j.days), extra: (Array.isArray(j.extra) ? j.extra : []).filter((x: unknown): x is string => typeof x === "string").slice(0, 4) };
      } catch {}
      const { cur, prev } = spans(pick.days);
      const [now, before] = await Promise.all([metrics(pick.metrics, cur), metrics(pick.metrics, prev)]);
      const facts: { name: string; value: number; before: number; change: number | null }[] = pick.metrics.map((k) => ({ name: METRICS[k].label, value: now[k], before: before[k], change: change(now[k], before[k]) }));
      const lines = facts.map((f) => `${f.name}: ${f.value} (the ${pick.days} days before: ${f.before}${f.change !== null ? `, ${f.change > 0 ? "+" : ""}${f.change}%` : ""})`);
      const extra: string[] = [];
      if (pick.extra.length) {
        const o = await overview(pick.days);
        if (pick.extra.includes("funnel")) extra.push(`Funnel: ${o.funnel.map((s) => `${s.label} ${s.n}`).join(" → ")}. Paid orders per 1,000 page reads: ${o.perThousand}.`);
        if (pick.extra.includes("sources")) extra.push(`Emails by form: ${o.sources.map((s) => `${s.source} ${s.n}`).join(", ") || "none"}. By campaign source: ${o.utm.map((s) => `${s.source} ${s.n}`).join(", ") || "none"}.`);
        if (pick.extra.includes("top")) extra.push(`Most read: ${o.top.map((t) => `${t.kind}/${t.slug} ${t.n}`).join(", ") || "none"}.`);
        if (pick.extra.includes("helpful")) extra.push(`Did this help: ${o.helpful.map((h) => `${h.kind}/${h.slug} yes ${h.yes} no ${h.no}`).join(", ") || "no answers yet"}.`);
        if (pick.extra.includes("searches")) extra.push(`Searches with no results: ${o.searches.map((s) => `"${s.q}" ${s.n}`).join(", ") || "none"}.`);
        if (pick.extra.includes("templates")) extra.push(`Templates (views, free downloads, sales): ${o.templates.map((t) => `${t.slug} ${t.views}/${t.downloads}/${t.sales}`).join(", ") || "none"}.`);
        if (pick.extra.includes("requests")) {
          const rq = await q<{ body: string; votes: number }>("select body, votes from mb.requests where status <> 'rejected' and created_at > now() - ($1 || ' days')::interval order by votes desc limit 8", [String(pick.days)]);
          extra.push(`Requests: ${rq.map((x) => `"${x.body.slice(0, 80)}" (${x.votes} votes)`).join(", ") || "none"}.`);
        }
      }
      const ans = await callAI(
        [
          { role: "system", content: answerPrompt },
          { role: "user", content: `Question: ${question}\nPeriod: ${cur.from} to ${cur.to} (end not included), compared with the ${pick.days} days before.\nNumbers (site database):\n${lines.join("\n")}\n${extra.join("\n")}\nNot connected: Google Analytics, Search Console, Google Ads, Meta Ads, Clarity.` },
        ],
        { maxTokens: 360, temperature: 0.3 },
      );
      if (!ans?.text) return error(503, "ai_failed", "The AI didn't answer this time. Try again in a minute.");
      const [row] = await q<{ id: number }>("insert into mb.ai_log (question, days, answer, facts) values ($1,$2,$3,$4) returning id", [question, pick.days, ans.text, JSON.stringify(facts)]);
      return NextResponse.json({ ok: true, id: row.id, answer: ans.text, facts, days: pick.days });
    }
    case "thumbs": {
      const id = Math.round(Number(b.id));
      const t = b.up === true ? 1 : b.up === false ? -1 : null;
      if (!id) return error(400, "invalid", "Bad request");
      await q("update mb.ai_log set thumbs = $2 where id = $1", [id, t]);
      return NextResponse.json({ ok: true });
    }
    case "plan-save": {
      const s = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
      const title = s(b.title, 160);
      if (!title) return error(422, "invalid", "Give the action a name.");
      const status = ["todo", "doing", "done"].includes(String(b.status)) ? String(b.status) : "todo";
      const check = /^\d{4}-\d{2}-\d{2}$/.test(String(b.check_on)) ? String(b.check_on) : null;
      const metric = isMetric(b.metric) ? b.metric : null;
      const id = typeof b.id === "string" && /^[0-9a-f-]{36}$/.test(b.id) ? b.id : null;
      if (id) await q("update mb.plan set title = $2, reason = $3, effort = $4, status = $5, metric = $6, check_on = $7 where id = $1", [id, title, s(b.reason, 400) || null, s(b.effort, 20) || null, status, metric, check]);
      else await q("insert into mb.plan (title, reason, effort, status, metric, check_on) values ($1,$2,$3,$4,$5,$6)", [title, s(b.reason, 400) || null, s(b.effort, 20) || null, status, metric, check]);
      return NextResponse.json({ ok: true });
    }
    case "plan-delete": {
      if (typeof b.id !== "string" || !/^[0-9a-f-]{36}$/.test(b.id)) return error(400, "invalid", "Bad request");
      await q("delete from mb.plan where id = $1", [b.id]);
      return NextResponse.json({ ok: true });
    }
    case "weekly-test": {
      const n = await weeklyReport(true);
      return n ? NextResponse.json({ ok: true }) : error(503, "email", "Couldn't send it. Check BREVO_SENDER_EMAIL and OWNER_EMAIL.");
    }
  }
  return error(400, "invalid", "Bad request");
}
