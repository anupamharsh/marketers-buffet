import "server-only";
import { randomBytes } from "node:crypto";
import { unstable_cache } from "next/cache";
import { q } from "./db";
import { refreshSite, saveCopy } from "./content";
import { cleanHref } from "./doc-clean";
import { ValidationError } from "./validate";
import { COPY } from "@/content/copy";
import { STICKER_PACKS } from "@/content/stickers";
import type { CharacterId } from "@/components/brand/Character";
import {
  CHARACTER_IDS,
  DEFAULT_SITE,
  PAGES,
  TEXT_COLORS,
  TEXT_SIZES,
  TONES,
  TYPES,
  resolveLayout,
  type NavItem,
  type PageKey,
  type PageLayout,
  type SectionConf,
  type SiteLayout,
  type StickerPlace,
  type TextStyle,
} from "@/content/page-layout";

/* Page editor storage: published layouts (cached with the rest of the content), drafts, versions. */

export type PageDraft = { layout?: PageLayout; site?: SiteLayout; copy?: Record<string, string> };
export const PAGE_KEYS = Object.keys(PAGES) as PageKey[];
const isKey = (k: unknown): k is PageKey | "site" => k === "site" || PAGE_KEYS.includes(k as PageKey);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").slice(0, max) : "");
const num = (v: unknown, min: number, max: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : d;
};
const pick = <T extends string>(v: unknown, list: readonly T[]) => (list.includes(v as T) ? (v as T) : undefined);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Sticker pictures the drawer offers: the crew's stickers and the free ones from each pack. */
const STICKER_SRC = new Map<string, { paid: boolean }>(STICKER_PACKS.flatMap((p) => p.free.map((s) => [s.src, { paid: false }] as const)));
/** Library ids that may be placed (loaded before each save). */
let LIB_IDS = new Set<string>();
async function loadLibIds() {
  LIB_IDS = new Set((await q<{ id: string }>("select id from mb.stickers where deleted_at is null")).map((r) => r.id));
}
const CHARACTERS = CHARACTER_IDS;

function cleanHrefOrEmpty(v: unknown) {
  const s = str(v, 500).trim();
  if (!s) return "";
  const h = cleanHref(s);
  if (!h) throw new ValidationError(`"${s.slice(0, 60)}" isn't a valid link. Use /page or https://…`);
  return h;
}

function cleanSticker(v: unknown): StickerPlace | null {
  if (!isObj(v)) return null;
  const lib = str(v.sticker, 60);
  const src = str(v.src, 500);
  const known = lib && LIB_IDS.has(lib) ? { paid: false } : STICKER_SRC.get(src);
  if (!known) return null;
  const act = pick(v.act, ["still", "wobble", "peel", "link"] as const) ?? "still";
  const out: StickerPlace = {
    id: /^[\w-]{1,40}$/.test(str(v.id, 40)) ? str(v.id, 40) : randomBytes(5).toString("hex"),
    ...(lib && LIB_IDS.has(lib) ? { sticker: lib } : {}),
    src,
    alt: str(v.alt, 200),
    ratio: num(v.ratio, 0.2, 5, 1),
    x: num(v.x, -10, 100, 80),
    y: num(v.y, -10, 100, 20),
    mx: num(v.mx, -10, 100, 70),
    my: num(v.my, -10, 100, 10),
    w: num(v.w, 60, 280, 160),
    mw: num(v.mw, 60, 280, 110),
    tilt: num(v.tilt, -30, 30, 4),
    z: v.z === "behind" ? "behind" : "front",
    act,
    show: pick(v.show, ["both", "desktop", "phone"] as const) ?? "both",
  };
  if (act === "link") {
    const href = cleanHrefOrEmpty(v.href);
    if (href) out.href = href;
    else out.act = "still";
  }
  if (DATE.test(str(v.from, 10))) out.from = str(v.from, 10);
  if (DATE.test(str(v.until, 10))) out.until = str(v.until, 10);
  if (known.paid) out.paid = true;
  return out;
}

function cleanStyle(v: unknown): TextStyle | null {
  if (!isObj(v)) return null;
  const s: TextStyle = {};
  const size = pick(v.size, TEXT_SIZES);
  if (size) s.size = size;
  const weight = [500, 700, 800].includes(Number(v.weight)) ? (Number(v.weight) as 500 | 700 | 800) : undefined;
  if (weight) s.weight = weight;
  const align = pick(v.align, ["left", "center", "right"] as const);
  if (align) s.align = align;
  const color = pick(v.color, TEXT_COLORS);
  if (color) s.color = color;
  return Object.keys(s).length ? s : null;
}

function cleanSection(v: unknown): SectionConf | null {
  if (!isObj(v)) return null;
  const type = str(v.type, 40);
  const id = str(v.id, 40);
  if (!TYPES[type] || !/^[\w-]{1,40}$/.test(id)) return null;
  const out: SectionConf = { id, type };
  if (v.hidden === true && !TYPES[type].fixed) out.hidden = true;
  const tone = pick(v.tone, TONES);
  if (tone && TYPES[type].canTone) out.tone = tone;
  if (typeof v.pattern === "boolean") out.pattern = v.pattern;
  if (isObj(v.character)) {
    const c = v.character;
    const ch: NonNullable<SectionConf["character"]> = {};
    if (CHARACTERS.includes(c.id as CharacterId)) ch.id = c.id as CharacterId;
    if (/^[a-z]{2,12}$/.test(str(c.eyes, 12))) ch.eyes = str(c.eyes, 12);
    if (/^[a-z]{2,12}$/.test(str(c.mouth, 12))) ch.mouth = str(c.mouth, 12);
    const side = pick(c.side, ["left", "right"] as const);
    if (side) ch.side = side;
    if (isObj(c.nudge)) ch.nudge = { x: num(c.nudge.x, -160, 160, 0), y: num(c.nudge.y, -160, 160, 0) };
    if (Object.keys(ch).length) out.character = ch;
  }
  const align = pick(v.align, ["left", "center", "right"] as const);
  if (align) out.align = align;
  if (isObj(v.text)) {
    const t: Record<string, string> = {};
    for (const [k, val] of Object.entries(v.text).slice(0, 30)) if (/^[\w-]{1,30}$/.test(k) && typeof val === "string") t[k] = str(val, 2000);
    if (Object.keys(t).length) out.text = t;
  }
  if (isObj(v.styles)) {
    const st: Record<string, TextStyle> = {};
    for (const [k, val] of Object.entries(v.styles).slice(0, 30)) {
      const c = /^[\w-]{1,30}$/.test(k) ? cleanStyle(val) : null;
      if (c) st[k] = c;
    }
    if (Object.keys(st).length) out.styles = st;
  }
  if (isObj(v.buttons)) {
    const b: NonNullable<SectionConf["buttons"]> = {};
    for (const [k, val] of Object.entries(v.buttons).slice(0, 10)) {
      if (!/^[\w-]{1,30}$/.test(k) || !isObj(val)) continue;
      const one: NonNullable<SectionConf["buttons"]>[string] = {};
      if (typeof val.label === "string") one.label = str(val.label, 60);
      if (typeof val.href === "string") one.href = cleanHrefOrEmpty(val.href);
      const style = pick(val.style, ["main", "second"] as const);
      if (style) one.style = style;
      b[k] = one;
    }
    if (Object.keys(b).length) out.buttons = b;
  }
  if (Array.isArray(v.stickers)) {
    const st = v.stickers.slice(0, 12).map(cleanSticker).filter((x): x is StickerPlace => x !== null);
    if (st.length) out.stickers = st;
  }
  return out;
}

export function cleanLayout(key: PageKey, v: unknown): PageLayout {
  const list = isObj(v) && Array.isArray(v.sections) ? v.sections : [];
  const seen = new Set<string>();
  const sections = list
    .slice(0, 40)
    .map(cleanSection)
    .filter((s): s is SectionConf => s !== null && !seen.has(s.id) && Boolean(seen.add(s.id)));
  return resolveLayout(key, { sections });
}

function cleanNav(v: unknown, max: number): NavItem[] {
  return (Array.isArray(v) ? v : [])
    .slice(0, max)
    .flatMap((n) => {
      if (!isObj(n)) return [];
      const label = str(n.label, 40).trim();
      const raw = str(n.href, 500).trim();
      if (!label || !raw) return [];
      const href = raw === "mailto:{email}" ? raw : cleanHrefOrEmpty(raw);
      return [{ label, href, ...(n.hidden === true ? { hidden: true } : {}) }];
    });
}

export function cleanSite(v: unknown): SiteLayout {
  if (!isObj(v)) return DEFAULT_SITE;
  const nav = cleanNav(v.nav, 8);
  const footer = (Array.isArray(v.footer) ? v.footer : []).slice(0, 4).flatMap((c) => (isObj(c) && str(c.title, 30).trim() ? [{ title: str(c.title, 30).trim(), links: cleanNav(c.links, 8) }] : []));
  return { nav: nav.length ? nav : DEFAULT_SITE.nav, footer: footer.length ? footer : DEFAULT_SITE.footer };
}

/** Words changed on the page that belong to Site text: only plain line and paragraph fields. */
const COPY_OK = new Set(COPY.filter((f) => f.type === "line" || f.type === "text").map((f) => f.key));
function cleanCopy(v: unknown) {
  const out: Record<string, string> = {};
  if (isObj(v)) for (const [k, val] of Object.entries(v)) if (COPY_OK.has(k) && typeof val === "string") out[k] = str(val, 3000);
  return out;
}

function cleanDraft(key: PageKey | "site", v: unknown): PageDraft {
  const o = isObj(v) ? v : {};
  if (key === "site") return { site: cleanSite(o.site) };
  return { layout: cleanLayout(key, o.layout), copy: cleanCopy(o.copy) };
}

// ── Reading (public) ────────────────────────────────────────────────

const published = unstable_cache(
  async (): Promise<Record<string, unknown>> => {
    const rows = await q<{ key: string; data: unknown }>("select key, data from mb.pages where data is not null");
    return Object.fromEntries(rows.map((r) => [r.key, r.data]));
  },
  ["mb-pages"],
  { tags: ["content"], revalidate: 300 },
);

export async function getPageLayout(key: PageKey): Promise<PageLayout> {
  try {
    const all = await published();
    return resolveLayout(key, (all[key] as PageLayout | undefined) ?? null);
  } catch {
    return resolveLayout(key, null);
  }
}

export async function getSiteLayout(): Promise<SiteLayout> {
  try {
    const all = await published();
    return all.site ? cleanSite(all.site) : DEFAULT_SITE;
  } catch {
    return DEFAULT_SITE;
  }
}

/** The draft behind a private share link (only that page's working copy). */
export async function draftByToken(token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const r = await q<{ key: string; draft: PageDraft | null; data: unknown }>("select key, draft, data from mb.pages where preview_token = $1", [token]);
  if (!r[0] || !isKey(r[0].key)) return null;
  const key = r[0].key;
  if (key === "site") return { key, site: cleanSite(r[0].draft?.site ?? r[0].data) };
  return { key, layout: resolveLayout(key, r[0].draft?.layout ?? (r[0].data as PageLayout | null)), copy: r[0].draft?.copy ?? {} };
}

// ── Editing (staff) ─────────────────────────────────────────────────

export async function adminGetPage(key: PageKey | "site") {
  const r = await q<{ data: unknown; draft: PageDraft | null; draft_at: string | null; draft_by: string | null; updated_at: string; updated_by: string | null }>(
    "select data, draft, draft_at::text, draft_by, updated_at::text, updated_by from mb.pages where key = $1",
    [key],
  );
  const row = r[0];
  if (key === "site") {
    const live = row?.data ? cleanSite(row.data) : DEFAULT_SITE;
    return { live: { site: live }, draft: row?.draft?.site ? { site: cleanSite(row.draft.site) } : null, savedAt: row?.draft_at ?? row?.updated_at ?? null };
  }
  const live = { layout: resolveLayout(key, (row?.data as PageLayout | null) ?? null), copy: {} };
  const draft = row?.draft ? { layout: resolveLayout(key, row.draft.layout ?? null), copy: row.draft.copy ?? {} } : null;
  return { live, draft, savedAt: row?.draft_at ?? row?.updated_at ?? null };
}

export async function saveDraft(key: PageKey | "site", data: unknown, by: string) {
  if (!isKey(key)) throw new ValidationError("Unknown page.");
  await loadLibIds();
  const d = cleanDraft(key, data);
  await q(
    `insert into mb.pages (key, draft, draft_at, draft_by) values ($1, $2::jsonb, now(), $3)
     on conflict (key) do update set draft = $2::jsonb, draft_at = now(), draft_by = $3`,
    [key, JSON.stringify(d), by],
  );
}

/** Publish: the draft becomes what visitors see; words that belong to Site text go there. */
export async function publishPage(key: PageKey | "site", data: unknown, by: string) {
  if (!isKey(key)) throw new ValidationError("Unknown page.");
  await loadLibIds();
  const d = cleanDraft(key, data);
  const live = key === "site" ? d.site : d.layout;
  await q(
    `insert into mb.pages (key, data, draft, updated_at, updated_by) values ($1, $2::jsonb, null, now(), $3)
     on conflict (key) do update set data = $2::jsonb, draft = null, draft_at = null, draft_by = null, updated_at = now(), updated_by = $3`,
    [key, JSON.stringify(live), by],
  );
  await q("insert into mb.page_versions (key, data, created_by) values ($1, $2::jsonb, $3)", [key, JSON.stringify(d), by]);
  if (d.copy && Object.keys(d.copy).length) await saveCopy(d.copy, by);
  refreshSite();
}

export async function discardPageDraft(key: PageKey | "site") {
  if (!isKey(key)) throw new ValidationError("Unknown page.");
  await q("update mb.pages set draft = null, draft_at = null, draft_by = null where key = $1", [key]);
}

export async function pageVersions(key: PageKey | "site") {
  return q<{ id: string; name: string | null; created_at: string; created_by: string | null }>(
    "select id::text, name, created_at::text, created_by from mb.page_versions where key = $1 order by created_at desc limit 50",
    [key],
  );
}

export async function pageVersion(key: PageKey | "site", id: string) {
  if (!/^\d{1,18}$/.test(id)) return null;
  const r = await q<{ data: PageDraft }>("select data from mb.page_versions where key = $1 and id = $2", [key, id]);
  return r[0]?.data ?? null;
}

export async function pageToken(key: PageKey | "site", renew = false) {
  if (!isKey(key)) throw new ValidationError("Unknown page.");
  if (!renew) {
    const r = await q<{ preview_token: string | null }>("select preview_token from mb.pages where key = $1", [key]);
    if (r[0]?.preview_token) return r[0].preview_token;
  }
  const token = randomBytes(18).toString("base64url");
  await q(
    `insert into mb.pages (key, preview_token) values ($1, $2)
     on conflict (key) do update set preview_token = $2`,
    [key, token],
  );
  return token;
}
