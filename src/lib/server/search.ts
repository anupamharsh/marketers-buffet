import "server-only";
import { createHash } from "node:crypto";
import { q } from "./db";
import { getAiEdgeList, getAutomations, getPosts, getTemplates } from "./content";
import { bodyText, KIND_PATH } from "@/content";
import { TOOLS } from "@/content/tools";
import { plain } from "@/lib/text";
import type { Kind } from "@/content/types";

/*
 * Site search (round 2 "Search"): by words and by meaning, then both lists combined.
 * 1. Words: title, summary, tags, tools and body. Forgives one or two wrong letters
 *    and matches the start of words.
 * 2. Meaning: Cloudflare Workers AI text embeddings (bge-base, free plan), compared with
 *    each item's stored embedding. If that service is slow or down, word search still works.
 * 3. Order: reciprocal rank of both lists, a small lift for title matches and newer pieces.
 */

export type Hit = { kind: Kind; slug: string; label: string; title: string; sub: string; href: string; why: string };
export type SearchResult = { results: Hit[]; close: boolean; meaning: boolean };

type Doc = { kind: Kind; slug: string; label: string; title: string; sub: string; href: string; date: string | null; topic: string; fields: { w: number; words: string[] }[]; embedText: string };

const LABEL: Record<Kind, string> = { blog: "Blog", automations: "Automation", "ai-edge": "AI in Marketing", templates: "Template" };
const STOP = new Set("a an and the of to in on for with by is are was be it its this that my me i you your we our how what why who when do does did can from at or as not no so up".split(" "));

const stem = (w: string) => (w.length > 5 ? w.replace(/(ings|ing|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
export const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));

function edits(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** How well one query word matches one word of a piece: 1 exact, 0.85 start of word, 0.7 typo. */
function wordMatch(t: string, w: string) {
  if (t === w || stem(t) === stem(w)) return 1;
  if (t.length >= 3 && w.startsWith(t)) return 0.85;
  if (t.length >= 5 && w.length >= 5 && edits(stem(t), stem(w), t.length >= 8 ? 2 : 1) <= (t.length >= 8 ? 2 : 1)) return 0.7;
  return 0;
}

let docCache: { at: number; docs: Doc[] } | null = null;
async function docs(): Promise<Doc[]> {
  if (docCache && Date.now() - docCache.at < 60_000) return docCache.docs;
  const [posts, autos, ai, tpl] = await Promise.all([getPosts(), getAutomations(), getAiEdgeList(), getTemplates()]);
  const toolNames = (ids: string[]) => ids.map((t) => TOOLS[t as keyof typeof TOOLS]?.label ?? t);
  const make = (kind: Kind, slug: string, title: string, sub: string, date: string | null, tags: string[], body: string): Doc => ({
    kind,
    slug,
    label: LABEL[kind],
    title,
    sub,
    href: `${KIND_PATH[kind]}/${slug}`,
    date,
    topic: tags[0] ?? LABEL[kind],
    fields: [
      { w: 3, words: words(title) },
      { w: 2, words: words(sub) },
      { w: 2, words: words(tags.join(" ")) },
      { w: 1, words: [...new Set(words(body))].slice(0, 3000) },
    ],
    embedText: `${title}. ${sub}. ${tags.join(", ")}. ${body}`.slice(0, 2000),
  });
  const out: Doc[] = [
    ...posts.map((p) => make("blog", p.slug, plain(p.title), p.hook, p.date, [p.tag, ...(p.tags ?? [])], `${p.takeaways.join(" ")} ${bodyText(p)}`)),
    ...autos.map((a) => make("automations", a.slug, a.name, a.what, a.date, [...(a.tags ?? []), ...toolNames(a.tools)], bodyText(a))),
    ...ai.map((a) => make("ai-edge", a.slug, a.title, a.line, a.date, [a.tag, ...(a.tags ?? []), ...toolNames(a.tools)], bodyText(a))),
    ...tpl.map((t) => make("templates", t.slug, t.name, t.what, null, [...(t.tags ?? []), ...t.formats, t.price === null ? "free" : "paid"], `${t.inside.join(" ")} ${t.whoFor.join(" ")}`)),
  ];
  docCache = { at: Date.now(), docs: out };
  return out;
}

function byWords(list: Doc[], query: string) {
  const terms = [...new Set(words(query))];
  if (!terms.length) return [];
  return list
    .map((d) => {
      let total = 0;
      let titleHit = false;
      let why = "";
      for (const t of terms) {
        let best = 0;
        let bestField = -1;
        let bestWord = "";
        d.fields.forEach((f, fi) => {
          for (const w of f.words) {
            const m = wordMatch(t, w) * f.w;
            if (m > best) {
              best = m;
              bestField = fi;
              bestWord = w;
            }
            if (m === f.w) break;
          }
        });
        total += best / 3;
        if (bestField === 0) titleHit = true;
        if (best > 0 && !why) why = best / d.fields[bestField].w < 0.8 ? `Close to "${t}"` : bestField === 0 ? `Title has "${bestWord}"` : bestField === 2 ? `Tagged ${bestWord}` : `Mentions "${bestWord}"`;
      }
      return { d, score: total / terms.length, titleHit, why };
    })
    .filter((x) => x.score > 0.08)
    .sort((a, b) => b.score - a.score);
}

// ── Meaning ─────────────────────────────────────────────────────────
const MODEL = "@cf/baai/bge-base-en-v1.5";
async function embed(texts: string[], timeoutMs: number): Promise<number[][] | null> {
  const account = process.env.CF_ACCOUNT_ID;
  const token = process.env.CF_AI_TOKEN || process.env.BUFF_AI_KEY;
  if (!account || !token || !texts.length) return null;
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${MODEL}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ text: texts }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) return null;
    const d = (await r.json()) as { result?: { data?: number[][] } };
    return d.result?.data?.length === texts.length ? d.result.data : null;
  } catch {
    return null;
  }
}
const cosine = (a: number[], b: number[]) => {
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na * nb) || 1);
};
const hashOf = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);

/** Stored embeddings for every piece; missing or changed ones are made now (a few at a time). */
async function docVectors(list: Doc[]): Promise<Map<string, number[]>> {
  const rows = await q<{ kind: string; slug: string; hash: string; vec: number[] }>("select kind, slug, hash, vec from mb.embeddings").catch(() => []);
  const have = new Map(rows.map((r) => [`${r.kind}:${r.slug}`, r]));
  const out = new Map<string, number[]>();
  const todo: Doc[] = [];
  for (const d of list) {
    const r = have.get(`${d.kind}:${d.slug}`);
    if (r && r.hash === hashOf(d.embedText)) out.set(`${d.kind}:${d.slug}`, r.vec);
    else todo.push(d);
  }
  for (let i = 0; i < Math.min(todo.length, 60); i += 20) {
    const batch = todo.slice(i, i + 20);
    const vecs = await embed(
      batch.map((d) => d.embedText),
      6000,
    );
    if (!vecs) break;
    for (let j = 0; j < batch.length; j++) {
      const d = batch[j];
      out.set(`${d.kind}:${d.slug}`, vecs[j]);
      await q(
        `insert into mb.embeddings (kind, slug, hash, vec) values ($1,$2,$3,$4)
         on conflict (kind, slug) do update set hash = $3, vec = $4, updated_at = now()`,
        [d.kind, d.slug, hashOf(d.embedText), vecs[j]],
      ).catch(() => {});
    }
  }
  return out;
}

const queryCache = new Map<string, number[]>();
async function queryVector(query: string) {
  const key = query.toLowerCase().trim();
  const hit = queryCache.get(key);
  if (hit) return hit;
  // bge models want this prefix on short search queries.
  const v = await embed([`Represent this sentence for searching relevant passages: ${key}`], 1500);
  if (!v) return null;
  if (queryCache.size > 500) queryCache.clear();
  queryCache.set(key, v[0]);
  return v[0];
}

/** Meaning scores at or above this count as a real match; below it, "close". */
const STRONG = 0.64;
const CLOSE = 0.55;

export async function search(query: string, kind: Kind | null, limit = 12): Promise<SearchResult> {
  const all = await docs();
  const list = kind ? all.filter((d) => d.kind === kind) : all;
  const wordHits = byWords(list, query);
  const [qv, vecs] = await Promise.all([queryVector(query), docVectors(all)]);
  const meaning = qv
    ? list
        .map((d) => ({ d, cos: vecs.has(`${d.kind}:${d.slug}`) ? cosine(qv, vecs.get(`${d.kind}:${d.slug}`)!) : 0 }))
        .filter((x) => x.cos >= CLOSE)
        .sort((a, b) => b.cos - a.cos)
    : [];

  if (process.env.SEARCH_DEBUG) console.log("search", query, meaning.slice(0, 6).map((x) => `${x.d.slug} ${x.cos.toFixed(3)}`), wordHits.slice(0, 4).map((x) => `${x.d.slug} ${x.score.toFixed(2)}`));
  const strongWords = wordHits.filter((x) => x.score >= 0.4);
  const strongMeaning = meaning.filter((x) => x.cos >= STRONG);
  if (!strongWords.length && !strongMeaning.length) {
    const close = [...wordHits.map((x) => ({ d: x.d, why: x.why })), ...meaning.map((x) => ({ d: x.d, why: `About ${x.d.topic.toLowerCase()}` }))];
    const seen = new Set<string>();
    const results = close.filter((x) => !seen.has(x.d.href) && seen.add(x.d.href)).slice(0, 3);
    return { results: results.map(({ d, why }) => hit(d, why)), close: results.length > 0, meaning: Boolean(qv) };
  }

  // Combine: reciprocal rank of both lists, then the small lifts.
  const score = new Map<string, { d: Doc; s: number; why: string }>();
  const add = (d: Doc, rank: number, why: string) => {
    const k = d.href;
    const cur = score.get(k) ?? { d, s: 0, why };
    cur.s += 1 / (60 + rank);
    score.set(k, cur);
  };
  strongWords.forEach((x, i) => add(x.d, i, x.why));
  strongMeaning.forEach((x, i) => add(x.d, i, `About ${x.d.topic.toLowerCase()}`));
  const now = Date.now();
  for (const v of score.values()) {
    const w = strongWords.find((x) => x.d.href === v.d.href);
    if (w?.titleHit) v.s += 0.004;
    if (v.d.date) v.s += 0.002 * Math.max(0, 1 - (now - Date.parse(v.d.date)) / (365 * 864e5));
  }
  const results = [...score.values()].sort((a, b) => b.s - a.s).slice(0, limit);
  return { results: results.map((x) => hit(x.d, x.why)), close: false, meaning: Boolean(qv) };
}

const hit = (d: Doc, why: string): Hit => ({ kind: d.kind, slug: d.slug, label: d.label, title: d.title, sub: d.sub, href: d.href, why });

/** Every search and its result count, without names. */
export async function logSearch(query: string, kind: Kind | null, results: number, meaning: boolean) {
  await q("insert into mb.searches (q, kind, results, meaning) values ($1,$2,$3,$4)", [query.toLowerCase().slice(0, 100), kind, results, meaning]).catch(() => {});
}
