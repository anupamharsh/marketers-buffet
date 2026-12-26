import "server-only";
import { randomBytes } from "node:crypto";
import { unstable_cache } from "next/cache";
import { q } from "./db";
import { refreshSite } from "./content";
import { checkSvg } from "./images";
import { headObject, MEDIA_BUCKET, publicMediaUrl, putObject, removeObject } from "./storage";
import { ValidationError } from "./validate";
import { cleanHref } from "./doc-clean";
import { KIND_PATH } from "@/content";
import { PAGES, type PageKey } from "@/content/page-layout";
import { STICKER_DEFAULTS, STICKER_MAX, type StickerMap, type StickerRule } from "@/content/sticker-lib";
import type { Doc, DocNode } from "@/content/doc";
import type { Kind } from "@/content/types";

/* Sticker library: records, files, versions, bin, rules and numbers (sticker handoff). */

type Row = { id: string; name: string; words: string; tags: string[]; src: string; path: string | null; width: number | null; height: number | null; versions: { src: string; path: string | null; width: number | null; height: number | null; at: string }[]; deleted_at: string | null; seed: boolean; created_at: string; created_by: string | null };

const KEY_RE = /^stickers\/[0-9a-f]{10}-[a-z0-9-]{1,40}\.(png|webp|gif|svg)$/;
const EXT: Record<string, string> = { "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" };
const safe = (s: string) => s.toLowerCase().replace(/\.[^.]*$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "sticker";
export const stickerKey = (name: string, type: string) => `stickers/${randomBytes(5).toString("hex")}-${safe(name)}.${EXT[type]}`;
export const isStickerType = (t: string) => t in EXT;

// ── Reading (site) ──────────────────────────────────────────────────

const cachedMap = unstable_cache(
  async (): Promise<StickerMap> => {
    const rows = await q<Row>("select id, name, words, src, width, height, tags from mb.stickers where deleted_at is null");
    return Object.fromEntries(rows.map((r) => [r.id, { id: r.id, name: r.name, words: r.words, src: r.src, w: r.width ?? 600, h: r.height ?? 600, tags: r.tags }]));
  },
  ["mb-stickers"],
  { tags: ["content"], revalidate: 300 },
);
export const getStickerMap = () => cachedMap().catch(() => ({}) as StickerMap);

const cachedRules = unstable_cache(async () => q<StickerRule>("select id, sticker_id, kind, category, slugs, place, look, date_from::text, date_until::text from mb.sticker_rules"), ["mb-sticker-rules"], {
  tags: ["content"],
  revalidate: 300,
});
export const getStickerRules = () => cachedRules().catch(() => [] as StickerRule[]);

/** Rules for one item, by section, category and list, within their dates. */
export function rulesFor(rules: StickerRule[], kind: Kind, slug: string, category: string | undefined, today: string) {
  return rules.filter(
    (r) =>
      r.kind === kind &&
      (!r.category || r.category === category) &&
      (!r.slugs?.length || r.slugs.includes(slug)) &&
      (!r.date_from || r.date_from <= today) &&
      (!r.date_until || r.date_until >= today),
  );
}

const filled = (n: DocNode) => n.type === "paragraph" && (n.content ?? []).some((c) => c.type === "text" && c.text?.trim());

/**
 * Puts rule stickers into a page's text, at their place. A sticker placed by hand near the
 * same spot wins. If the post is shorter than the chosen paragraph, nothing shows.
 */
export function applyRules(doc: Doc, rules: StickerRule[]): Doc {
  if (!rules.length) return doc;
  const content = [...doc.content];
  const near = (i: number) => content.slice(Math.max(0, i - 1), i + 2).some((n) => n.type === "sticker");
  const inserts: { at: number; node: DocNode }[] = [];
  for (const r of rules) {
    let at = -1;
    if (r.place === "end") at = content.length;
    else if (r.place === "quote") at = content.findIndex((n) => n.type === "blockquote") + 1 || -1;
    else {
      const want = Number(r.place.slice(2));
      let seen = 0;
      for (let i = 0; i < content.length; i++) {
        if (filled(content[i]) && ++seen === want) {
          at = i + 1;
          break;
        }
      }
    }
    if (at <= 0 || near(at - 1)) continue;
    inserts.push({ at, node: { type: "sticker", attrs: { ...STICKER_DEFAULTS, ...r.look, sticker: r.sticker_id, from: r.date_from ?? "", until: r.date_until ?? "" } } });
  }
  for (const x of inserts.sort((a, b) => b.at - a.at)) content.splice(x.at, 0, x.node);
  return { ...doc, content };
}

// ── Numbers ─────────────────────────────────────────────────────────

export async function countStickers(views: string[], taps: string[]) {
  const ok = (id: string) => /^[\w-]{1,60}$/.test(id);
  for (const id of [...new Set(views)].filter(ok).slice(0, 20)) await q("insert into mb.sticker_stats (sticker_id, views) values ($1, 1) on conflict (day, sticker_id) do update set views = mb.sticker_stats.views + 1", [id]);
  for (const id of [...new Set(taps)].filter(ok).slice(0, 5)) await q("insert into mb.sticker_stats (sticker_id, taps) values ($1, 1) on conflict (day, sticker_id) do update set taps = mb.sticker_stats.taps + 1", [id]);
}

// ── Where each sticker is used ──────────────────────────────────────

type Use = { label: string; href: string };

function stickersInDoc(d: unknown, out: Set<string>) {
  const walk = (n: DocNode) => {
    if (n.type === "sticker" && typeof n.attrs?.sticker === "string") out.add(n.attrs.sticker);
    n.content?.forEach(walk);
  };
  const doc = d as Doc | undefined;
  if (doc?.content) doc.content.forEach(walk);
}

export async function usage(): Promise<Record<string, Use[]>> {
  const out: Record<string, Use[]> = {};
  const add = (id: string, u: Use) => (out[id] ??= []).some((x) => x.href === u.href) || out[id].push(u);
  const content = await q<{ kind: Kind; slug: string; data: Record<string, unknown>; draft: Record<string, unknown> | null }>("select kind, slug, data, draft from mb.content");
  for (const r of content) {
    const ids = new Set<string>();
    for (const d of [r.data, r.draft]) if (d) for (const k of ["doc", "docAbove", "docBelow"]) stickersInDoc(d[k], ids);
    const title = String(r.data.title ?? r.data.name ?? r.slug);
    for (const id of ids) add(id, { label: title, href: `${KIND_PATH[r.kind]}/${r.slug}` });
  }
  const pages = await q<{ key: string; data: { sections?: { stickers?: { sticker?: string }[] }[] } | null; draft: { layout?: { sections?: { stickers?: { sticker?: string }[] }[] } } | null }>("select key, data, draft from mb.pages");
  for (const p of pages) {
    if (!(p.key in PAGES)) continue;
    const page = PAGES[p.key as PageKey];
    for (const secs of [p.data?.sections, p.draft?.layout?.sections]) for (const s of secs ?? []) for (const st of s.stickers ?? []) if (st.sticker) add(st.sticker, { label: page.label, href: page.path });
  }
  const rules = await q<{ sticker_id: string; kind: Kind }>("select sticker_id, kind from mb.sticker_rules");
  for (const r of rules) add(r.sticker_id, { label: `Rule: all ${r.kind === "ai-edge" ? "AI in Marketing" : r.kind} pages`, href: "/admin?tab=stickers" });
  return out;
}

// ── Admin ───────────────────────────────────────────────────────────

/**
 * "How many readers scroll past the spot, before and after the sticker was added"
 * (sticker handoff, dashboard numbers): the share of readers who got as far as the
 * sticker, in the 28 days before it was first seen there and since.
 */
export async function scrollPast(): Promise<Record<string, { page: string; pos: number; since: string; before: number | null; after: number | null; readersAfter: number }[]>> {
  const rows = await q<{ sticker_id: string; page: string; pos: number; first_day: string; b_all: number; b_reach: number; a_all: number; a_reach: number }>(
    `with s as (
       select sticker_id, page, pos, first_day,
         case split_part(page, '/', 2) when 'ai-in-marketing' then 'ai-edge' else split_part(page, '/', 2) end as kind,
         split_part(page, '/', 3) as slug, floor(pos * 10)::int as need
       from mb.sticker_spots)
     select s.sticker_id, s.page, s.pos, s.first_day::text,
       coalesce(sum(c.n) filter (where c.day < s.first_day and c.day >= s.first_day - 28 and c.bucket <= 10), 0)::int as b_all,
       coalesce(sum(c.n) filter (where c.day < s.first_day and c.day >= s.first_day - 28 and c.bucket <= 10 and c.bucket >= s.need), 0)::int as b_reach,
       coalesce(sum(c.n) filter (where c.day >= s.first_day and c.bucket <= 10), 0)::int as a_all,
       coalesce(sum(c.n) filter (where c.day >= s.first_day and c.bucket <= 10 and c.bucket >= s.need), 0)::int as a_reach
     from s left join mb.scroll c on c.kind = s.kind and c.slug = s.slug
     group by s.sticker_id, s.page, s.pos, s.first_day`,
  ).catch(() => []);
  const out: Record<string, { page: string; pos: number; since: string; before: number | null; after: number | null; readersAfter: number }[]> = {};
  for (const r of rows) {
    (out[r.sticker_id] ??= []).push({
      page: r.page,
      pos: r.pos,
      since: r.first_day,
      before: r.b_all ? Math.round((r.b_reach / r.b_all) * 100) : null,
      after: r.a_all ? Math.round((r.a_reach / r.a_all) * 100) : null,
      readersAfter: r.a_all,
    });
  }
  return out;
}

export async function adminList(bin: boolean) {
  const [rows, used, stats, past] = await Promise.all([
    q<Row>(`select id, name, words, tags, src, path, width, height, versions, deleted_at::text, seed, created_at::text, created_by from mb.stickers where deleted_at is ${bin ? "not " : ""}null order by created_at desc, name`),
    usage(),
    q<{ sticker_id: string; views: number; taps: number }>("select sticker_id, sum(views)::int as views, sum(taps)::int as taps from mb.sticker_stats group by sticker_id"),
    scrollPast(),
  ]);
  const st = Object.fromEntries(stats.map((s) => [s.sticker_id, s]));
  return rows.map((r) => ({ ...r, used: used[r.id] ?? [], views: st[r.id]?.views ?? 0, taps: st[r.id]?.taps ?? 0, spots: past[r.id] ?? [] }));
}

function cleanText(name: unknown, words: unknown) {
  const n = typeof name === "string" ? name.trim().slice(0, 80) : "";
  const w = typeof words === "string" ? words.trim().slice(0, 300) : "";
  if (!n) throw new ValidationError("Give the sticker a name.");
  if (!w) throw new ValidationError(`Write the words on "${n}" for screen readers.`);
  return { n, w };
}
const cleanTags = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).filter((t): t is string => typeof t === "string").map((t) => t.trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 10);
const dim = (v: unknown) => (typeof v === "number" && v > 0 && v < 20000 ? Math.round(v) : null);

/** A file the browser uploaded (stickers/…), or SVG text checked and stored here. Returns src, path, mime. */
async function takeFile(b: { key?: unknown; svg?: unknown; name?: unknown }) {
  if (typeof b.svg === "string") {
    if (b.svg.length > STICKER_MAX) throw new ValidationError("Stickers can be up to 2 MB.");
    const check = checkSvg(b.svg);
    if (!check.ok) throw new ValidationError(check.why);
    const key = stickerKey(String(b.name || "sticker"), "image/svg+xml");
    await putObject(MEDIA_BUCKET(), key, Buffer.from(b.svg, "utf8"), "image/svg+xml");
    return { src: publicMediaUrl(key), path: key, mime: "image/svg+xml", w: check.w, h: check.h };
  }
  const key = typeof b.key === "string" ? b.key : "";
  if (!KEY_RE.test(key)) throw new ValidationError("Bad upload.");
  const head = await headObject(MEDIA_BUCKET(), key);
  if (!head) throw new ValidationError("The upload didn't arrive. Try again.");
  if (head.size > STICKER_MAX) {
    await removeObject(MEDIA_BUCKET(), key).catch(() => {});
    throw new ValidationError("Stickers can be up to 2 MB.");
  }
  return { src: publicMediaUrl(key), path: key, mime: Object.keys(EXT).find((t) => key.endsWith(`.${EXT[t]}`)) ?? "image/png", w: null, h: null };
}

export async function createSticker(b: Record<string, unknown>, by: string) {
  const { n, w } = cleanText(b.name, b.words);
  const f = await takeFile(b);
  const id = `st-${randomBytes(6).toString("hex")}`;
  await q("insert into mb.stickers (id, name, words, tags, src, path, width, height, mime, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)", [id, n, w, cleanTags(b.tags), f.src, f.path, f.w ?? dim(b.w), f.h ?? dim(b.h), f.mime, by]);
  refreshSite();
  return id;
}

export async function updateSticker(id: string, b: Record<string, unknown>) {
  const { n, w } = cleanText(b.name, b.words);
  await q("update mb.stickers set name = $2, words = $3, tags = $4, updated_at = now() where id = $1", [id, n, w, cleanTags(b.tags)]);
  refreshSite();
}

/** Replace file: a new address (so no old saved copy shows), the old one kept as one of the last 5. */
export async function replaceSticker(id: string, b: Record<string, unknown>) {
  const cur = (await q<Row>("select * from mb.stickers where id = $1", [id]))[0];
  if (!cur) throw new ValidationError("That sticker is gone.");
  const f = await takeFile({ ...b, name: cur.name });
  const versions = [{ src: cur.src, path: cur.path, width: cur.width, height: cur.height, at: new Date().toISOString() }, ...(cur.versions ?? [])];
  for (const old of versions.slice(5)) if (old.path) await removeObject(MEDIA_BUCKET(), old.path).catch(() => {});
  await q("update mb.stickers set src = $2, path = $3, width = $4, height = $5, mime = $6, versions = $7::jsonb, updated_at = now() where id = $1", [id, f.src, f.path, f.w ?? dim(b.w), f.h ?? dim(b.h), f.mime, JSON.stringify(versions.slice(0, 5))]);
  refreshSite();
}

export async function restoreVersion(id: string, at: string) {
  const cur = (await q<Row>("select * from mb.stickers where id = $1", [id]))[0];
  const v = cur?.versions.find((x) => x.at === at);
  if (!cur || !v) throw new ValidationError("That version is gone.");
  const versions = [{ src: cur.src, path: cur.path, width: cur.width, height: cur.height, at: new Date().toISOString() }, ...cur.versions.filter((x) => x.at !== at)].slice(0, 5);
  await q("update mb.stickers set src = $2, path = $3, width = $4, height = $5, versions = $6::jsonb, updated_at = now() where id = $1", [id, v.src, v.path, v.width, v.height, JSON.stringify(versions)]);
  refreshSite();
}

export async function binSticker(id: string, restore = false) {
  await q(`update mb.stickers set deleted_at = ${restore ? "null" : "now()"} where id = $1`, [id]);
  refreshSite();
}

/** Daily: stickers in the bin for 30 days are deleted for good, with their files. */
export async function purgeBin() {
  const rows = await q<Row>("delete from mb.stickers where deleted_at < now() - interval '30 days' returning path, versions");
  for (const r of rows) for (const p of [r.path, ...(r.versions ?? []).map((v) => v.path)]) if (p) await removeObject(MEDIA_BUCKET(), p).catch(() => {});
}

// ── Rules ───────────────────────────────────────────────────────────

const KINDS: Kind[] = ["blog", "automations", "ai-edge", "templates"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function cleanRule(b: Record<string, unknown>) {
  const kind = KINDS.includes(b.kind as Kind) ? (b.kind as Kind) : null;
  if (!kind) throw new ValidationError("Pick the pages.");
  if (typeof b.sticker_id !== "string") throw new ValidationError("Pick a sticker.");
  const place = typeof b.place === "string" && /^(p:([1-9]|1\d|20)|quote|end)$/.test(b.place) ? b.place : null;
  if (!place) throw new ValidationError("Pick where it goes.");
  const l = (typeof b.look === "object" && b.look) || {};
  const o = l as Record<string, unknown>;
  const num = (v: unknown, min: number, max: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.round(Number(v)))) : d);
  const look = {
    side: (["right", "left", "between", "corner"] as const).find((x) => x === o.side) ?? "right",
    w: num(o.w, 80, 280, 220),
    mw: num(o.mw, 60, 280, 150),
    tilt: num(o.tilt, -10, 10, 4),
    show: (["both", "desktop", "phone"] as const).find((x) => x === o.show) ?? "both",
    move: (["pop", "still", "wobble"] as const).find((x) => x === o.move) ?? "pop",
    href: typeof o.href === "string" && o.href.trim() ? (cleanHref(o.href.trim()) ?? "") : "",
    ms: (["right", "left", "center"] as const).find((x) => x === o.ms) ?? "right",
  };
  const slugs = Array.isArray(b.slugs) ? b.slugs.filter((s): s is string => typeof s === "string" && /^[a-z0-9-]{1,90}$/.test(s)).slice(0, 200) : [];
  return {
    sticker_id: b.sticker_id,
    kind,
    category: typeof b.category === "string" && b.category.trim() ? b.category.trim().slice(0, 40) : null,
    slugs: slugs.length ? slugs : null,
    place,
    look,
    date_from: typeof b.date_from === "string" && DATE.test(b.date_from) ? b.date_from : null,
    date_until: typeof b.date_until === "string" && DATE.test(b.date_until) ? b.date_until : null,
  };
}

export async function saveRule(b: Record<string, unknown>, by: string) {
  const r = cleanRule(b);
  const ok = await q("select 1 from mb.stickers where id = $1 and deleted_at is null", [r.sticker_id]);
  if (!ok.length) throw new ValidationError("That sticker is gone.");
  const vals = [r.sticker_id, r.kind, r.category, r.slugs, r.place, JSON.stringify(r.look), r.date_from, r.date_until];
  if (typeof b.id === "string" && /^[0-9a-f-]{36}$/.test(b.id)) await q("update mb.sticker_rules set sticker_id=$2, kind=$3, category=$4, slugs=$5, place=$6, look=$7::jsonb, date_from=$8, date_until=$9 where id = $1", [b.id, ...vals]);
  else await q("insert into mb.sticker_rules (sticker_id, kind, category, slugs, place, look, date_from, date_until, created_by) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9)", [...vals, by]);
  refreshSite();
}

export async function deleteRule(id: string) {
  await q("delete from mb.sticker_rules where id = $1", [id]);
  refreshSite();
}

export const listRules = () => q("select r.*, r.date_from::text as date_from, r.date_until::text as date_until, s.name as sticker_name, s.src from mb.sticker_rules r join mb.stickers s on s.id = r.sticker_id order by r.created_at desc");
