import "server-only";
import { unstable_cache } from "next/cache";
import { q } from "./db";
import { getAiEdgeList, getAutomations, getPosts, getTemplates } from "./content";
import { blocksText, postMinutes } from "@/content";
import { STICKER_PACKS } from "@/content/stickers";
import { STARTER_FIT, type Fit } from "@/content/for-you";
import { wordsOf, type Candidate } from "@/lib/for-you";
import { plain } from "@/lib/text";

/*
 * Everything the For you page can pick from: posts, automations, AI in
 * Marketing pages, templates and sticker packs, each with its tags, a word list
 * for "what are you stuck on" and how popular it was in the last 28 days.
 */

export const READ_KINDS = ["blog", "automations", "ai-edge", "templates", "stickers"] as const;
export type ReadKind = (typeof READ_KINDS)[number];

const EMPTY: Fit = { topics: [], goals: [], who: [] };
const fitOf = (key: string, own?: Fit, minutes?: number): Fit => {
  const f = own ?? STARTER_FIT[key] ?? EMPTY;
  return { ...EMPTY, ...f, minutes: f.minutes ?? minutes };
};

/** Reads (anonymous counter), downloads and paid orders in the last 28 days, by "kind:slug". */
const popularity = unstable_cache(
  async (): Promise<Record<string, number>> => {
    const out: Record<string, number> = {};
    const add = (key: string, n: number) => (out[key] = (out[key] ?? 0) + n);
    try {
      const [reads, downloads, sold] = await Promise.all([
        q<{ kind: string; slug: string; n: string }>("select kind, slug, sum(n)::text as n from mb.reads where day > current_date - 28 group by kind, slug"),
        q<{ slug: string; n: string }>("select template_slug as slug, count(*)::text as n from mb.downloads where created_at > now() - interval '28 days' group by template_slug"),
        q<{ kind: string; slug: string; n: string }>(
          `select i.kind, i.slug, count(*)::text as n from mb.order_items i join mb.orders o on o.id = i.order_id
           where o.status = 'paid' and o.paid_at > now() - interval '28 days' group by i.kind, i.slug`,
        ),
      ]);
      for (const r of reads) add(`${r.kind}:${r.slug}`, Number(r.n));
      // A download or a sale says more than a page view.
      for (const r of downloads) add(`templates:${r.slug}`, Number(r.n) * 3);
      for (const r of sold) add(`${r.kind === "sticker_pack" ? "stickers" : "templates"}:${r.slug}`, Number(r.n) * 3);
    } catch (e) {
      console.warn("for-you: popularity unavailable:", (e as Error).message);
    }
    return out;
  },
  ["mb-popularity"],
  { revalidate: 3600 },
);

export async function getCandidates(): Promise<Candidate[]> {
  const [posts, autos, ai, templates, pop] = await Promise.all([getPosts(), getAutomations(), getAiEdgeList(), getTemplates(), popularity()]);
  const c = (key: string) => pop[key] ?? 0;
  return [
    ...posts.map((p): Candidate => {
      const key = `blog:${p.slug}`;
      return {
        key,
        group: "read",
        label: "Blog",
        tone: "lilac",
        title: plain(p.title),
        href: `/blog/${p.slug}`,
        line: p.hook,
        fit: fitOf(key, p.fit, postMinutes(p)),
        words: wordsOf(`${plain(p.title)} ${p.hook} ${p.tag} ${p.takeaways.join(" ")} ${blocksText(p.body)}`),
        popular: c(key),
      };
    }),
    ...autos.map((a): Candidate => {
      const key = `automations:${a.slug}`;
      return { key, group: "work", label: "Automation", tone: "mint", title: a.name, href: `/automations/${a.slug}`, line: a.what, fit: fitOf(key, a.fit), words: wordsOf(`${a.name} ${a.what} ${a.tools.join(" ")} ${blocksText(a.body)}`), popular: c(key) };
    }),
    ...ai.map((a): Candidate => {
      const key = `ai-edge:${a.slug}`;
      return { key, group: "work", label: "AI in Marketing", tone: "blue", title: a.title, href: `/ai-edge/${a.slug}`, line: a.line, fit: fitOf(key, a.fit), words: wordsOf(`${a.title} ${a.line} ${a.tag} ${a.tools.join(" ")} ${blocksText(a.body)}`), popular: c(key) };
    }),
    ...templates.map((t): Candidate => {
      const key = `templates:${t.slug}`;
      return {
        key,
        group: "take",
        label: t.price === null ? "Free template" : `Template, ₹${t.price.toLocaleString("en-IN")}`,
        tone: "pink",
        title: t.name,
        href: `/templates/${t.slug}`,
        line: t.what,
        fit: fitOf(key, t.fit),
        words: wordsOf(`${t.name} ${t.what} ${t.inside.join(" ")} ${t.whoFor.join(" ")}`),
        popular: c(key),
      };
    }),
    ...STICKER_PACKS.map((p): Candidate => {
      const key = `stickers:${p.slug}`;
      return { key, group: "take", label: `Sticker pack, ₹${p.price}`, tone: "yellow", title: `${p.name} sticker pack`, href: `/stickers/${p.slug}`, line: p.line, fit: fitOf(key), words: wordsOf(`${p.name} ${p.line} ${p.free.map((s) => s.name).join(" ")}`), popular: c(key) };
    }),
  ];
}

/** Scoring data only (no titles), for re-ordering cards that are already on the page. */
export async function getFits(keys: string[]) {
  const all = await getCandidates();
  const want = new Set(keys);
  return Object.fromEntries(all.filter((c) => want.has(c.key)).map((c) => [c.key, { fit: c.fit, words: c.words, popular: 0 }]));
}
