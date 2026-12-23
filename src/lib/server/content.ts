import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { q } from "./db";
import { cleanItem, cleanSlug, ValidationError } from "./validate";
import { COPY, COPY_DEFAULTS, type CopyMap } from "@/content/copy";
import { site as siteDefaults } from "@/content/site";
import { TOOLS } from "@/content/tools";
import { blocksText, KIND_PATH, type SearchItem } from "@/content";
import { plain } from "@/lib/text";
import type { AiEdge, Automation, Kind, Post, Template } from "@/content/types";
import { posts as seedPosts } from "@/content/blog";
import { automations as seedAutomations } from "@/content/automations";
import { aiEdge as seedAiEdge } from "@/content/ai-edge";
import { templates as seedTemplates } from "@/content/templates";

/*
 * Where the site gets its content.
 *   1. The database (what the admin dashboard saves).
 *   2. If a kind has no rows yet, or the database can't be reached, the starter
 *      content in src/content/*.ts, so the public site never shows an empty page.
 * Reads are cached for 5 minutes and cleared the moment something is saved.
 */

export const KINDS: Kind[] = ["blog", "automations", "ai-edge", "templates"];
export type AnyItem = Post | Automation | AiEdge | Template;

const SEED: Record<Kind, AnyItem[]> = {
  blog: seedPosts,
  automations: seedAutomations,
  "ai-edge": seedAiEdge,
  templates: seedTemplates,
};

type Row = { slug: string; status: "draft" | "published"; publish_at: string | null; updated_at: string; data: Record<string, unknown> };

const cachedRows = unstable_cache(
  async (kind: Kind): Promise<Row[]> =>
    q<Row>("select slug, status, publish_at::text as publish_at, updated_at::text as updated_at, data from mb.content where kind = $1", [kind]),
  ["mb-content-rows"],
  { tags: ["content"], revalidate: 300 },
);

async function rowsOrSeed(kind: Kind): Promise<Row[]> {
  try {
    const rows = await cachedRows(kind);
    if (rows.length) return rows;
  } catch (e) {
    console.warn("content: database unavailable, using starter content:", (e as Error).message);
  }
  return SEED[kind].map((d) => ({ slug: d.slug, status: "published" as const, publish_at: null, updated_at: "", data: d as unknown as Record<string, unknown> }));
}

const live = (r: Row) => r.status === "published" && (!r.publish_at || Date.parse(r.publish_at) <= Date.now());
const item = <T,>(r: Row) => ({ ...r.data, slug: r.slug }) as T;
const byDateDesc = <T extends { date: string }>(a: T, b: T) => b.date.localeCompare(a.date);

async function list<T>(kind: Kind): Promise<T[]> {
  return (await rowsOrSeed(kind)).filter(live).map((r) => item<T>(r));
}

export const getPosts = async () => (await list<Post>("blog")).sort(byDateDesc);
export const getAutomations = async () => (await list<Automation>("automations")).sort(byDateDesc);
export const getAiEdgeList = async () => (await list<AiEdge>("ai-edge")).sort(byDateDesc);
export const getTemplates = async () => list<Template>("templates");

export const getPost = async (slug: string) => (await getPosts()).find((p) => p.slug === slug);
export const getAutomation = async (slug: string) => (await getAutomations()).find((a) => a.slug === slug);
export const getAiEdge = async (slug: string) => (await getAiEdgeList()).find((a) => a.slug === slug);
export const getTemplate = async (slug: string) => (await getTemplates()).find((t) => t.slug === slug);

/** Site-wide search index (blogs, automations, AI pages and templates). */
export async function getSearchIndex(): Promise<SearchItem[]> {
  const [p, a, e, t] = await Promise.all([getPosts(), getAutomations(), getAiEdgeList(), getTemplates()]);
  return [
    ...p.map((x) => ({ kind: "blog" as const, label: "Blog", title: plain(x.title), sub: x.hook, href: `/blog/${x.slug}`, keywords: `${x.tag} ${blocksText(x.body).slice(0, 400)}` })),
    ...a.map((x) => ({ kind: "automations" as const, label: "Automation", title: x.name, sub: x.what, href: `/automations/${x.slug}`, keywords: x.tools.map((k) => TOOLS[k].label).join(" ") })),
    ...e.map((x) => ({ kind: "ai-edge" as const, label: "AI edge", title: x.title, sub: x.line, href: `/ai-edge/${x.slug}`, keywords: `${x.tag} ${x.tools.map((k) => TOOLS[k].label).join(" ")}` })),
    ...t.map((x) => ({ kind: "templates" as const, label: "Template", title: x.name, sub: x.what, href: `/templates/${x.slug}`, keywords: `${x.formats.join(" ")} ${x.price === null ? "free" : "paid"}` })),
  ];
}

/** Used by bookmarks, recently viewed and the account page. */
export async function findItem(kind: Kind, slug: string) {
  return (await getSearchIndex()).find((i) => i.kind === kind && i.href === `${KIND_PATH[kind]}/${slug}`);
}

// ── Site text ───────────────────────────────────────────────────────
const cachedCopy = unstable_cache(async () => q<{ key: string; value: string }>("select key, value from mb.copy"), ["mb-copy"], { tags: ["content"], revalidate: 300 });

/** All editable text: database values over the defaults in src/content/copy.ts. */
export async function getCopy(): Promise<CopyMap> {
  const out: CopyMap = { ...COPY_DEFAULTS };
  try {
    for (const r of await cachedCopy()) if (r.key in COPY_DEFAULTS && r.value.trim() !== "") out[r.key] = r.value;
  } catch (e) {
    console.warn("copy: database unavailable, using defaults:", (e as Error).message);
  }
  return out;
}

export type SiteInfo = typeof siteDefaults;

export function siteFrom(c: CopyMap): SiteInfo {
  const phone = c["site.phone"];
  return {
    ...siteDefaults,
    owner: c["site.owner"],
    role: c["site.role"],
    company: c["site.company"],
    city: c["site.city"],
    phone,
    phoneHref: `tel:${phone.replace(/[^\d+]/g, "")}`,
    email: c["site.email"],
    instagram: c["site.instagram"],
    linkedin: c["site.linkedin"],
    tagline: c["site.tagline"],
    description: c["site.description"],
  };
}

export async function getSite(): Promise<SiteInfo> {
  return siteFrom(await getCopy());
}

export const lines = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean);

export type Photo = { src: string; alt: string };
export function photosFrom(c: CopyMap): Photo[] {
  try {
    const v = JSON.parse(c["home.photos"] || "[]");
    return Array.isArray(v) ? v.filter((p): p is Photo => typeof p?.src === "string" && p.src.startsWith("https://")).slice(0, 5) : [];
  } catch {
    return [];
  }
}

// ── Admin (never cached) ────────────────────────────────────────────
export type AdminRow = { slug: string; title: string; status: "draft" | "published"; publishAt: string | null; updatedAt: string; date: string; sub: string; price?: number | null };

const titleOf = (d: Record<string, unknown>) => String(d.title ?? d.name ?? "Untitled");

export async function adminList(kind: Kind): Promise<{ rows: AdminRow[]; imported: boolean }> {
  const db = await q<Row>("select slug, status, publish_at::text as publish_at, updated_at::text as updated_at, data from mb.content where kind = $1 order by updated_at desc", [kind]);
  const imported = db.length > 0;
  const rows = imported ? db : SEED[kind].map((d) => ({ slug: d.slug, status: "published" as const, publish_at: null, updated_at: "", data: d as unknown as Record<string, unknown> }));
  return {
    imported,
    rows: rows.map((r) => ({
      slug: r.slug,
      title: titleOf(r.data),
      status: r.status,
      publishAt: r.publish_at,
      updatedAt: r.updated_at,
      date: String(r.data.date ?? ""),
      sub: String(r.data.tag ?? (Array.isArray(r.data.formats) ? (r.data.formats as string[]).join(", ") : "")),
      price: kind === "templates" ? ((r.data.price as number | null) ?? null) : undefined,
    })),
  };
}

export async function adminGet(kind: Kind, slug: string) {
  const db = await q<Row>("select slug, status, publish_at::text as publish_at, updated_at::text as updated_at, data from mb.content where kind = $1 and slug = $2", [kind, slug]);
  if (db[0]) return { status: db[0].status, publishAt: db[0].publish_at, data: item<AnyItem>(db[0]) };
  const seed = SEED[kind].find((d) => d.slug === slug);
  return seed ? { status: "published" as const, publishAt: null, data: seed } : null;
}

/** First save for a kind copies the starter content in, so nothing disappears from the site. */
export async function ensureSeeded(kind: Kind, by: string) {
  const n = await q<{ n: string }>("select count(*)::text as n from mb.content where kind = $1", [kind]);
  if (Number(n[0].n) > 0) return 0;
  for (const d of SEED[kind]) {
    await q("insert into mb.content (kind, slug, status, data, updated_by) values ($1,$2,'published',$3::jsonb,$4) on conflict do nothing", [kind, d.slug, JSON.stringify(d), by]);
  }
  return SEED[kind].length;
}

export function refreshSite() {
  revalidateTag("content", "max");
  revalidatePath("/", "layout");
}

export async function saveItem(
  kind: Kind,
  input: { slug: string; originalSlug?: string | null; status: string; publishAt?: string | null; data: unknown },
  by: string,
) {
  const slug = cleanSlug(input.slug);
  const original = input.originalSlug ? cleanSlug(input.originalSlug) : null;
  const status = input.status === "published" ? "published" : "draft";
  let publishAt: string | null = null;
  if (status === "published" && input.publishAt) {
    const t = Date.parse(input.publishAt);
    if (Number.isNaN(t)) throw new ValidationError("That publish date isn't valid.");
    publishAt = new Date(t).toISOString();
  }
  const clean = cleanItem(kind, slug, input.data);
  await ensureSeeded(kind, by);
  if (original && original !== slug) {
    const clash = await q("select 1 from mb.content where kind = $1 and slug = $2", [kind, slug]);
    if (clash.length) throw new ValidationError("Another item already uses that address. Pick a different one.");
    await q("delete from mb.content where kind = $1 and slug = $2", [kind, original]);
  } else if (!original) {
    const clash = await q("select 1 from mb.content where kind = $1 and slug = $2", [kind, slug]);
    if (clash.length) throw new ValidationError("Another item already uses that address. Pick a different one.");
  }
  await q(
    `insert into mb.content (kind, slug, status, publish_at, data, updated_by) values ($1,$2,$3,$4,$5::jsonb,$6)
     on conflict (kind, slug) do update set status = $3, publish_at = $4, data = $5::jsonb, updated_at = now(), updated_by = $6`,
    [kind, slug, status, publishAt, JSON.stringify(clean), by],
  );
  refreshSite();
  return { slug, status };
}

export async function deleteItem(kind: Kind, slug: string, by: string) {
  await ensureSeeded(kind, by);
  await q("delete from mb.content where kind = $1 and slug = $2", [kind, cleanSlug(slug)]);
  refreshSite();
}

export async function adminCopy(): Promise<CopyMap> {
  const out: CopyMap = { ...COPY_DEFAULTS };
  for (const r of await q<{ key: string; value: string }>("select key, value from mb.copy")) if (r.key in COPY_DEFAULTS) out[r.key] = r.value;
  return out;
}

export async function saveCopy(values: unknown, by: string) {
  if (typeof values !== "object" || values === null) throw new ValidationError("Nothing to save.");
  const input = values as Record<string, unknown>;
  let n = 0;
  for (const field of COPY) {
    if (!(field.key in input)) continue;
    let v = typeof input[field.key] === "string" ? (input[field.key] as string).replace(/\r\n/g, "\n") : "";
    const max = field.type === "markdown" ? 20000 : field.type === "line" ? 300 : field.type === "photos" ? 4000 : 3000;
    v = v.slice(0, max);
    if (field.type === "photos") {
      let parsed: unknown;
      try {
        parsed = JSON.parse(v || "[]");
      } catch {
        throw new ValidationError("The photo list isn't valid.");
      }
      const photos = (Array.isArray(parsed) ? parsed : []).slice(0, 5).flatMap((p) => {
        const src = typeof p?.src === "string" ? p.src : "";
        if (!src.startsWith("https://")) return [];
        return [{ src, alt: typeof p.alt === "string" ? p.alt.slice(0, 200) : "" }];
      });
      v = JSON.stringify(photos);
    }
    if (field.key.endsWith(".instagram") || field.key.endsWith(".linkedin")) {
      if (v && !/^https:\/\//.test(v)) throw new ValidationError(`${field.label} must start with https://`);
    }
    await q(
      `insert into mb.copy (key, value, updated_by) values ($1,$2,$3)
       on conflict (key) do update set value = $2, updated_at = now(), updated_by = $3`,
      [field.key, v, by],
    );
    n++;
  }
  refreshSite();
  return n;
}
