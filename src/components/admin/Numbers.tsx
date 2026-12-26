"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui/Toaster";
import { formatDate } from "@/lib/text";
import { SOURCES, isSource } from "@/lib/sources";
import { Field, Panel, Select, TextInput, fail, useAdminApi, type Item } from "./kit";

/*
 * Numbers (round 1 "AI dashboard"), on the site's own database: Overview, Funnel,
 * Sources, Content, Trends, Site health, Ask, Plan. Outside tools show "Not connected"
 * until their access is given, never a zero.
 */

const TABS = [
  ["overview", "Overview"],
  ["funnel", "Funnel"],
  ["sources", "Sources"],
  ["content", "Content"],
  ["trends", "Trends"],
  ["health", "Site health"],
  ["ask", "Ask"],
  ["plan", "Plan"],
] as const;
type Tab = (typeof TABS)[number][0];
const MAIN = ["reads", "real_reads", "signups", "newsletter", "orders", "revenue", "downloads", "requests"];
const money = (k: string, v: number) => (k === "revenue" ? `₹${v.toLocaleString("en-IN")}` : v.toLocaleString("en-IN"));
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null);

function Bars({ rows, k, label }: { rows: Item[]; k: string; label: string }) {
  const max = Math.max(1, ...rows.map((r) => Number(r[k]) || 0));
  return (
    <figure>
      <svg viewBox={`0 0 ${rows.length * 12} 100`} className="h-28 w-full" preserveAspectRatio="none" role="img" aria-label={label}>
        {rows.map((r, i) => {
          const h = ((Number(r[k]) || 0) / max) * 96;
          return (
            <rect key={r.day} x={i * 12 + 1} y={100 - h} width={10} height={Math.max(h, 0.5)} rx={2} fill="#2b4bea">
              <title>{`${r.day}: ${r[k]}`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex justify-between text-xs text-indigo/65">
        <span>{rows[0]?.day}</span>
        <span>{label}</span>
        <span>{rows[rows.length - 1]?.day}</span>
      </figcaption>
    </figure>
  );
}

export function Numbers() {
  const { call, send, raw } = useAdminApi();
  const [tab, setTab] = useState<Tab>("overview");
  const [days, setDays] = useState(28);
  const [d, setD] = useState<Item | null>(null);
  const [trend, setTrend] = useState<{ metric: string; rows: Item[] }>({ metric: "reads", rows: [] });
  const [ask, setAsk] = useState({ q: "", busy: false, a: null as Item | null });
  const [asked, setAsked] = useState<Item[]>([]);
  const [plan, setPlan] = useState<Item[] | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  useEffect(() => {
    setD(null);
    call(`/api/admin/dash?days=${days}`).then(setD).catch(fail);
  }, [call, days]);
  useEffect(() => {
    if (tab === "trends") call(`/api/admin/dash?what=trend&metric=${trend.metric}&days=${days}`).then((x) => setTrend((t) => ({ ...t, rows: x.rows }))).catch(fail);
  }, [call, tab, trend.metric, days]);
  const loadPlan = useCallback(() => call("/api/admin/dash?what=plan").then((x) => setPlan(x.plan)).catch(fail), [call]);
  useEffect(() => {
    if (tab === "plan") void loadPlan();
    if (tab === "ask") call("/api/admin/dash?what=asked").then((x) => setAsked(x.rows)).catch(() => {});
  }, [call, tab, loadPlan]);

  async function question(text: string) {
    setAsk({ q: text, busy: true, a: null });
    try {
      const a = await send("/api/admin/dash", "POST", { action: "ask", question: text, days });
      setAsk({ q: text, busy: false, a });
    } catch (e) {
      fail(e);
      setAsk({ q: text, busy: false, a: null });
    }
  }
  const m = d?.metrics ?? {};
  const early = d && d.now.signups + d.now.orders < 30;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-extrabold">Numbers</h2>
          <p className="text-sm text-indigo/65">{d ? `${d.span.from} to ${formatDate(new Date(Date.parse(d.span.to) - 86_400_000).toISOString())}, against the ${days} days before. Site database only.` : "Loading…"}</p>
        </div>
        <div role="group" aria-label="Period" className="inline-flex overflow-hidden rounded-[10px] border border-indigo/15">
          {[7, 28, 90].map((n) => (
            <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)} className={`min-h-9 px-3 text-sm font-semibold ${days === n ? "bg-lilac" : "bg-white"}`}>
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-indigo/10">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${tab === id ? "border-blue text-blue" : "border-transparent"}`}>
            {label}
          </button>
        ))}
      </div>
      {!d ? null : tab === "overview" ? (
        <>
          {early ? <p className="rounded-[12px] bg-paleyellow p-3 text-sm font-semibold">Early numbers: under 30 sign-ups and orders in this period, so changes can be chance.</p> : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MAIN.map((k) => {
              const c = pct(d.now[k], d.before[k]);
              return (
                <div key={k} className="rounded-[14px] border border-indigo/12 bg-white p-4" title={m[k]?.hint}>
                  <p className="text-sm text-indigo/65">{m[k]?.label}</p>
                  <p className="mt-1 text-[1.5rem] font-extrabold">{money(k, d.now[k])}</p>
                  <p className={`text-xs font-semibold ${c === null ? "" : c >= 0 ? "text-[#0d7a43]" : "text-[#b3320b]"}`}>{c === null ? "new" : `${c > 0 ? "+" : ""}${c}%`} vs before</p>
                </div>
              );
            })}
            <div className="rounded-[14px] border border-dashed border-indigo/20 bg-white p-4">
              <p className="text-sm text-indigo/65">Ad spend and cost per sign-up</p>
              <p className="mt-1 font-extrabold">Not connected</p>
              <p className="text-xs">Needs Google Ads and Meta access</p>
            </div>
          </div>
          <Panel title="Every day">
            <div className="grid gap-6 md:grid-cols-3">
              <Bars rows={d.chart} k="reads" label="Page reads" />
              <Bars rows={d.chart} k="signups" label="New accounts" />
              <Bars rows={d.chart} k="revenue" label="Revenue (₹)" />
            </div>
          </Panel>
          <Panel title="Data sources">
            <ul className="grid gap-1 text-sm">
              {d.feeds.map((s: Item) => (
                <li key={s.name} className="flex flex-wrap gap-2">
                  <span className={`adm-pill ${s.state === "Connected" ? "bg-mint" : "bg-indigo/[0.07]"}`}>{s.state}</span>
                  <strong>{s.name}</strong> <span className="text-indigo/65">{s.note}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      ) : tab === "funnel" ? (
        <Panel title="From reading to paying">
          <ol className="grid gap-2">
            {d.funnel.map((s: Item, i: number) => {
              const first = d.funnel[0].n || 1;
              return (
                <li key={s.key} className="grid grid-cols-[160px_1fr_80px] items-center gap-3 text-sm">
                  <span className="font-semibold">{s.label}</span>
                  <span className="h-6 rounded bg-indigo/[0.06]">
                    <span className="block h-6 rounded bg-blue" style={{ width: `${Math.max(1, (s.n / first) * 100)}%` }} />
                  </span>
                  <span className="text-right font-bold">
                    {s.n.toLocaleString("en-IN")}
                    {i ? <span className="block text-xs font-normal">{d.funnel[i - 1].n ? `${Math.round((s.n / d.funnel[i - 1].n) * 100)}% of the step before` : ""}</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-sm">{d.leak ? `Biggest leak: from "${d.leak.from}" to "${d.leak.to}", where ${Math.round(d.leak.kept * 100)}% carry on.` : "Not enough data for the funnel yet."} Paid orders per 1,000 page reads: {d.perThousand}.</p>
          <p className="mt-2 text-xs text-indigo/65">A real read is 60% of the page and 30 seconds or more. Funnel by channel needs Google Analytics.</p>
        </Panel>
      ) : tab === "sources" ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Panel title="Emails by form">
            <SourceList rows={d.sources} />
          </Panel>
          <Panel title="Emails by campaign source (utm_source)">
            <ul className="grid gap-1 text-sm">
              {d.utm.length ? d.utm.map((u: Item) => <li key={u.source}>{u.source}: {u.n}</li>) : <li>None in this period.</li>}
            </ul>
          </Panel>
        </div>
      ) : tab === "content" ? (
        <div className="grid gap-5">
          <Panel title="Most read">
            <ul className="grid gap-1 text-sm">{d.top.length ? d.top.map((t: Item) => <li key={`${t.kind}/${t.slug}`}>{t.kind}/{t.slug}: {t.n}</li>) : <li>No reads yet.</li>}</ul>
          </Panel>
          <Panel title="Did this help?">
            <ul className="grid gap-1 text-sm">{d.helpful.length ? d.helpful.map((h: Item) => <li key={`${h.kind}/${h.slug}`}>{h.kind}/{h.slug}: {h.yes} yes, {h.no} no</li>) : <li>No answers yet.</li>}</ul>
          </Panel>
          <Panel title="Templates">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-indigo/10">
                    <th className="py-2 pr-3">Template</th>
                    <th className="py-2 pr-3">Views</th>
                    <th className="py-2 pr-3">Free downloads</th>
                    <th className="py-2 pr-3">Sales</th>
                    <th className="py-2">Viewers who got it</th>
                  </tr>
                </thead>
                <tbody>
                  {d.templates.map((t: Item) => (
                    <tr key={t.slug} className="border-b border-indigo/5">
                      <td className="py-2 pr-3">{t.slug}</td>
                      <td className="py-2 pr-3">{t.views}</td>
                      <td className="py-2 pr-3">{t.downloads}</td>
                      <td className="py-2 pr-3">{t.sales}</td>
                      <td className="py-2">{t.views ? `${Math.round(((t.downloads + t.sales) / t.views) * 100)}%` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      ) : tab === "trends" ? (
        <Panel
          title="Trends"
          actions={
            <button
              type="button"
              className="adm-btn adm-btn-quiet !min-h-9"
              onClick={async () => {
                const r = await raw(`/api/admin/dash?what=trend&metric=${trend.metric}&days=${days}&csv=1`);
                const url = URL.createObjectURL(await r.blob());
                const a = document.createElement("a");
                a.href = url;
                a.download = `${trend.metric}-${days}-days.csv`;
                a.click();
              }}
            >
              Download CSV
            </button>
          }
        >
          <div className="max-w-[280px]">
            <Select value={trend.metric} onChange={(metric) => setTrend({ metric, rows: [] })} options={Object.entries(m).map(([k, v]) => ({ value: k, label: (v as Item).label }))} />
          </div>
          {trend.rows.length ? (
            <div className="mt-4 grid gap-4">
              <Bars rows={trend.rows} k="value" label={`${m[trend.metric]?.label}, this period`} />
              <Bars rows={trend.rows} k="before" label="The period before" />
            </div>
          ) : (
            <p className="mt-4 text-sm">Loading…</p>
          )}
        </Panel>
      ) : tab === "health" ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Panel title="Searches that found nothing">
            <ul className="grid gap-1 text-sm">{d.searches.length ? d.searches.map((s: Item) => <li key={s.q}>&quot;{s.q}&quot;: {s.n}</li>) : <li>None. Every search found something.</li>}</ul>
          </Panel>
          <Panel title="Speed, uptime and errors">
            <p className="text-sm">Loading speed, tap response and layout shift need Google Search Console or Clarity. Uptime: cron-job.org emails you if the site stops answering its hourly ping.</p>
          </Panel>
        </div>
      ) : tab === "ask" ? (
        <div className="grid gap-5">
          <Panel title="Ask about the numbers">
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                if (ask.q.trim()) void question(ask.q.trim());
              }}
            >
              <input className="adm-field flex-1" maxLength={300} value={ask.q} placeholder="Where do people drop off?" onChange={(e) => setAsk({ ...ask, q: e.target.value })} />
              <button type="submit" className="adm-btn" disabled={ask.busy || !d.ai}>
                {ask.busy ? "Thinking…" : "Ask"}
              </button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {["Where do people drop off?", "What should I write next?", "Which form brings the most emails?", "Why did sign-ups change?", "What are the three best things to do this week?"].map((s) => (
                <button key={s} type="button" className="adm-btn adm-btn-quiet !min-h-8 text-xs" onClick={() => question(s)} disabled={ask.busy || !d.ai}>
                  {s}
                </button>
              ))}
            </div>
            {!d.ai ? <p className="mt-3 text-sm">The AI isn&apos;t connected, so questions are off. All the tabs still work.</p> : null}
            {ask.a ? (
              <div className="mt-5 grid gap-4">
                <p className="whitespace-pre-line rounded-[12px] bg-offwhite p-4">{ask.a.answer}</p>
                <table className="text-left text-sm">
                  <thead>
                    <tr className="border-b border-indigo/10">
                      <th className="py-1 pr-3">Number (site database)</th>
                      <th className="py-1 pr-3">Last {ask.a.days} days</th>
                      <th className="py-1 pr-3">Before</th>
                      <th className="py-1">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(ask.a.facts ?? []).map((f: Item) => (
                      <tr key={f.name}>
                        <td className="py-1 pr-3">{f.name}</td>
                        <td className="py-1 pr-3">{f.value}</td>
                        <td className="py-1 pr-3">{f.before}</td>
                        <td className="py-1">{f.change === null ? "new" : `${f.change}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex gap-2 text-sm">
                  Useful?
                  {[true, false].map((up) => (
                    <button key={String(up)} type="button" className="adm-btn adm-btn-quiet !min-h-8" onClick={() => send("/api/admin/dash", "POST", { action: "thumbs", id: ask.a!.id, up }).then(() => toast("Thanks.")).catch(fail)}>
                      {up ? "👍" : "👎"}
                    </button>
                  ))}
                  <button type="button" className="adm-btn adm-btn-quiet !min-h-8" onClick={() => (setItem({ title: ask.q, reason: String(ask.a!.answer).slice(0, 400), status: "todo" }), setTab("plan"))}>
                    Add to the plan
                  </button>
                </div>
                <p className="text-xs text-indigo/65">The AI only explains numbers the site worked out. It never sees names or emails, and it never changes anything.</p>
              </div>
            ) : null}
          </Panel>
          {asked.length ? (
            <Panel title="Asked before">
              <ul className="grid gap-1 text-sm">
                {asked.map((a) => (
                  <li key={a.id}>
                    <button type="button" className="text-left underline" onClick={() => setAsk({ q: a.question, busy: false, a: { ...a, facts: [] } })}>
                      {a.question}
                    </button>{" "}
                    <span className="text-indigo/65">{formatDate(a.created_at)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => send("/api/admin/dash", "POST", { action: "weekly-test" }).then(() => toast("Sent. Check your inbox.")).catch(fail)}>
            Email me this week&apos;s summary now
          </button>
        </div>
      ) : (
        <div className="grid gap-5">
          {item ? (
            <Panel title={item.id ? "Edit action" : "New action"}>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Action" className="md:col-span-2">
                  <TextInput value={item.title ?? ""} max={160} onChange={(title) => setItem({ ...item, title })} />
                </Field>
                <Field label="Why" className="md:col-span-2">
                  <TextInput value={item.reason ?? ""} max={400} onChange={(reason) => setItem({ ...item, reason })} />
                </Field>
                <Field label="Effort">
                  <Select value={item.effort ?? ""} onChange={(effort) => setItem({ ...item, effort })} options={[{ value: "", label: "Not set" }, { value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]} />
                </Field>
                <Field label="Status">
                  <Select value={item.status ?? "todo"} onChange={(status) => setItem({ ...item, status })} options={[{ value: "todo", label: "To do" }, { value: "doing", label: "Doing" }, { value: "done", label: "Done" }]} />
                </Field>
                <Field label="Number to watch">
                  <Select value={item.metric ?? ""} onChange={(metric) => setItem({ ...item, metric })} options={[{ value: "", label: "None" }, ...Object.entries(m).map(([k, v]) => ({ value: k, label: (v as Item).label }))]} />
                </Field>
                <Field label="Check if it worked on">
                  <input type="date" className="adm-field" value={item.check_on ?? ""} onChange={(e) => setItem({ ...item, check_on: e.target.value })} />
                </Field>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" className="adm-btn" onClick={() => send("/api/admin/dash", "POST", { action: "plan-save", ...item }).then(() => (setItem(null), loadPlan())).catch(fail)}>
                  Save
                </button>
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setItem(null)}>
                  Cancel
                </button>
              </div>
            </Panel>
          ) : (
            <button type="button" className="adm-btn justify-self-start" onClick={() => setItem({ status: "todo" })}>
              + New action
            </button>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            {(["todo", "doing", "done"] as const).map((st) => (
              <Panel key={st} title={st === "todo" ? "To do" : st === "doing" ? "Doing" : "Done"}>
                <ul className="grid gap-2">
                  {(plan ?? [])
                    .filter((p) => p.status === st)
                    .map((p) => (
                      <li key={p.id} className="rounded-[12px] border border-indigo/12 p-3 text-sm">
                        <button type="button" className="text-left font-bold underline-offset-2 hover:underline" onClick={() => setItem({ ...p })}>
                          {p.title}
                        </button>
                        {p.reason ? <p className="mt-1">{p.reason}</p> : null}
                        <p className="mt-1 text-xs text-indigo/65">
                          {[p.effort, p.check_on ? `check ${p.check_on}` : ""].filter(Boolean).join(" · ")}
                          {p.before !== undefined ? ` · ${m[p.metric]?.label}: ${p.before} before → ${p.after} after` : ""}
                        </p>
                      </li>
                    ))}
                </ul>
              </Panel>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SourceList({ rows }: { rows?: Item[] }) {
  if (!rows?.length) return <p className="text-sm">None in this period.</p>;
  return (
    <ul className="grid gap-1 text-sm">
      {rows.map((s) => (
        <li key={s.source} className="flex items-center gap-2">
          <span className="adm-pill" style={isSource(s.source) ? { background: SOURCES[s.source].bg, color: SOURCES[s.source].fg } : undefined}>
            {isSource(s.source) ? SOURCES[s.source].label : s.source}
          </span>
          {s.n}
        </li>
      ))}
    </ul>
  );
}
