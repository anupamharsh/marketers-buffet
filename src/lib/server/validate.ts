import "server-only";
import { TOOLS, type ToolId } from "@/content/tools";
import { cleanFit } from "@/content/for-you";
import { AI_TAGS, BLOG_TAGS, TEMPLATE_TYPES, type TemplateType, type AiEdge, type Automation, type Block, type Cover, type Format, type Kind, type Pic, type Post, type Shape, type Template, type Writing } from "@/content/types";
import { cleanDoc } from "./doc-clean";

/*
 * Everything the admin dashboard saves passes through here first. Anything that
 * is the wrong type, too long or unsafe (for example a javascript: link) is
 * dropped or trimmed, so a bad save can never break a public page.
 */

export class ValidationError extends Error {}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHAPES: Shape[] = ["dots", "grid", "contours"];
const FORMATS: Format[] = ["PDF", "Notion", "Docs", "Sheets", "Canva", "ZIP"];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function str(v: unknown, max: number, { required = false, label = "Text" }: { required?: boolean; label?: string } = {}) {
  const s = typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "";
  if (required && !s) throw new ValidationError(`${label} is required.`);
  return s;
}

/** Same-site path or https URL only (no javascript:, data:, http:). */
export function url(v: unknown, { allowEmpty = true }: { allowEmpty?: boolean } = {}) {
  const s = str(v, 1000);
  if (!s) {
    if (allowEmpty) return "";
    throw new ValidationError("A link is required.");
  }
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  try {
    const u = new URL(s);
    if (u.protocol === "https:") return u.toString();
  } catch {}
  throw new ValidationError(`"${s.slice(0, 60)}" isn't a valid https link.`);
}

function tools(v: unknown): ToolId[] {
  return [...new Set(arr(v).filter((t): t is ToolId => typeof t === "string" && t in TOOLS))].slice(0, 8);
}

/** A chosen picture: link, alt text, pixel size and the important spot (0-100 %). */
export function pic(v: unknown, label: string): Pic | undefined {
  if (!isObj(v) || typeof v.src !== "string" || !v.src) return undefined;
  const out: Pic = { src: url(v.src, { allowEmpty: false }), alt: str(v.alt, 200) || label };
  const w = Math.round(Number(v.w));
  const h = Math.round(Number(v.h));
  if (w > 0 && h > 0 && w <= 20000 && h <= 20000) Object.assign(out, { w, h });
  if (isObj(v.focus)) {
    const x = Number(v.focus.x);
    const y = Number(v.focus.y);
    if (x >= 0 && x <= 100 && y >= 0 && y <= 100 && !(x === 50 && y === 50)) out.focus = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  }
  return out;
}

function cover(v: unknown): Cover {
  const o = isObj(v) ? v : {};
  const shape = SHAPES.includes(o.shape as Shape) ? (o.shape as Shape) : "dots";
  const out: Cover = { shape };
  const image = pic(o.image, "Cover image");
  if (image) out.image = image;
  return out;
}

/** Round 2 writing fields: editor text, top and share pictures, Google title and description, tags. */
function writing(o: Obj, { doc = true, top = true } = {}): Writing {
  const out: Writing = {};
  if (doc) {
    const d = cleanDoc(o.doc);
    if (d) out.doc = d;
  }
  if (top) {
    const t = pic(o.top, "Top picture");
    if (t) out.top = t;
  }
  const share = pic(o.share, "Share picture");
  if (share) out.share = share;
  const seoTitle = str(o.seoTitle, 120);
  if (seoTitle) out.seoTitle = seoTitle;
  const seoDescription = str(o.seoDescription, 300);
  if (seoDescription) out.seoDescription = seoDescription;
  const tags = [...new Set(lines(o.tags, 12, 40).map((t) => t.replace(/^#/, "")))].filter(Boolean);
  if (tags.length) out.tags = tags;
  if (o.noRules === true) out.noRules = true;
  return out;
}

function lines(v: unknown, max: number, each: number) {
  return arr(v)
    .map((x) => str(x, each))
    .filter(Boolean)
    .slice(0, max);
}

function image(v: unknown, label: string) {
  const o = isObj(v) ? v : {};
  const src = typeof o.src === "string" && o.src ? url(o.src, { allowEmpty: false }) : undefined;
  return { src, alt: str(o.alt, 200) || label, caption: str(o.caption, 300) || undefined, label: str(o.label, 40) || undefined };
}

export function cleanBlock(raw: unknown): Block | null {
  if (!isObj(raw)) return null;
  switch (raw.type) {
    case "p":
    case "h3":
    case "h2": {
      const text = str(raw.text, raw.type === "p" ? 6000 : 200);
      return text ? ({ type: raw.type, text } as Block) : null;
    }
    case "quote": {
      const text = str(raw.text, 600);
      return text ? { type: "quote", text, cite: str(raw.cite, 120) || undefined } : null;
    }
    case "callout": {
      const text = str(raw.text, 1200);
      return text ? { type: "callout", text, title: str(raw.title, 120) || undefined } : null;
    }
    case "image": {
      const i = image(raw, "Image");
      return { type: "image", src: i.src, alt: i.alt, caption: i.caption };
    }
    case "gallery": {
      const items = arr(raw.items)
        .slice(0, 12)
        .map((x) => {
          const i = image(x, "Image");
          return { src: i.src, alt: i.alt, caption: i.caption };
        });
      return items.length ? { type: "gallery", items } : null;
    }
    case "beforeAfter": {
      const b = image(isObj(raw.before) ? raw.before : {}, "Before");
      const a = image(isObj(raw.after) ? raw.after : {}, "After");
      return { type: "beforeAfter", before: { src: b.src, alt: b.alt, label: b.label }, after: { src: a.src, alt: a.alt, label: a.label } };
    }
    case "video": {
      const u = typeof raw.url === "string" && raw.url ? url(raw.url) : "";
      return { type: "video", url: u || undefined, title: str(raw.title, 160) || "Video", caption: str(raw.caption, 300) || undefined };
    }
    case "prompt": {
      const prompt = str(raw.prompt, 6000);
      if (!prompt) return null;
      const tool = typeof raw.tool === "string" && raw.tool in TOOLS ? (raw.tool as ToolId) : undefined;
      return { type: "prompt", prompt, output: str(raw.output, 6000) || undefined, tool };
    }
    case "flow": {
      const steps = arr(raw.steps)
        .slice(0, 8)
        .flatMap((s) => (isObj(s) && typeof s.tool === "string" && s.tool in TOOLS ? [{ tool: s.tool as ToolId, label: str(s.label, 120) }] : []));
      return steps.length ? { type: "flow", steps, caption: str(raw.caption, 300) || undefined } : null;
    }
    case "steps": {
      const items = arr(raw.items)
        .slice(0, 20)
        .flatMap((s) => (isObj(s) && (str(s.title, 160) || str(s.text, 1500)) ? [{ title: str(s.title, 160), text: str(s.text, 1500) }] : []));
      return items.length ? { type: "steps", items } : null;
    }
    case "code": {
      const code = str(raw.code, 20000);
      return code ? { type: "code", code, lang: str(raw.lang, 20) || undefined } : null;
    }
    case "table": {
      const head = arr(raw.head)
        .slice(0, 8)
        .map((h) => str(h, 80));
      if (!head.length) return null;
      const rows = arr(raw.rows)
        .slice(0, 60)
        .map((r) => head.map((_, i) => str(arr(r)[i], 400)));
      return { type: "table", head, rows, caption: str(raw.caption, 200) || undefined };
    }
    case "list": {
      const items = lines(raw.items, 40, 400);
      return items.length ? { type: "list", items, ordered: raw.ordered === true } : null;
    }
    default:
      return null;
  }
}

function blocks(v: unknown): Block[] {
  return arr(v)
    .slice(0, 300)
    .map(cleanBlock)
    .filter((b): b is Block => b !== null);
}

function date(v: unknown) {
  const s = str(v, 10);
  return DATE_RE.test(s) ? s : new Date().toISOString().slice(0, 10);
}

export function cleanSlug(v: unknown) {
  const s = str(v, 90);
  if (!SLUG_RE.test(s)) throw new ValidationError("The address (slug) can only use lowercase letters, numbers and single dashes.");
  return s;
}

/** Round 2 template shop details. Empty values are left out. */
function shopDetails(o: Obj): Partial<Template> {
  const out: Partial<Template> = {};
  if (TEMPLATE_TYPES.includes(o.type as TemplateType)) out.type = o.type as TemplateType;
  const pages = str(o.pages, 40);
  if (pages) out.pages = pages;
  const version = str(o.version, 20);
  if (version) out.version = version;
  const updated = str(o.updated, 10);
  if (DATE_RE.test(updated)) out.updated = updated;
  for (const k of ["skip", "steps", "needs"] as const) {
    const l = lines(o[k], k === "steps" ? 6 : 5, 300);
    if (l.length) out[k] = l;
  }
  const video = typeof o.video === "string" && o.video.trim() ? url(o.video) : "";
  if (video) out.video = video;
  const changes = arr(o.changes)
    .slice(0, 20)
    .flatMap((c) => (isObj(c) && DATE_RE.test(str(c.date, 10)) && str(c.note, 300) ? [{ date: str(c.date, 10), version: str(c.version, 20) || undefined, note: str(c.note, 300) }] : []));
  if (changes.length) out.changes = changes.sort((a, b) => b.date.localeCompare(a.date));
  if (isObj(o.sample) && typeof o.sample.url === "string" && o.sample.url.trim()) out.sample = { label: str(o.sample.label, 80) || "Download a sample", url: url(o.sample.url, { allowEmpty: false }) };
  if (o.featured === true) out.featured = true;
  return out;
}

/** Returns the clean item for the kind, or throws a ValidationError with a message the editor can show. */
export function cleanItem(kind: Kind, slug: string, input: unknown): Post | Automation | AiEdge | Template {
  const o = isObj(input) ? input : {};
  switch (kind) {
    case "blog": {
      const tag = BLOG_TAGS.includes(o.tag as (typeof BLOG_TAGS)[number]) ? (o.tag as Post["tag"]) : BLOG_TAGS[0];
      const t = lines(o.takeaways, 3, 300);
      return {
        slug,
        title: str(o.title, 200, { required: true, label: "Title" }),
        tag,
        hook: str(o.hook, 300),
        date: date(o.date),
        cover: cover(o.cover),
        featured: o.featured === true || undefined,
        takeaways: [t[0] ?? "", t[1] ?? "", t[2] ?? ""],
        body: blocks(o.body),
        fit: cleanFit(o.fit),
        ...writing(o),
      };
    }
    case "automations":
      return {
        slug,
        name: str(o.name, 200, { required: true, label: "Name" }),
        what: str(o.what, 300),
        tools: tools(o.tools),
        date: date(o.date),
        cover: cover(o.cover),
        body: blocks(o.body),
        fit: cleanFit(o.fit),
        ...writing(o),
      };
    case "ai-edge": {
      const tag = AI_TAGS.includes(o.tag as (typeof AI_TAGS)[number]) ? (o.tag as AiEdge["tag"]) : AI_TAGS[0];
      return {
        slug,
        title: str(o.title, 200, { required: true, label: "Title" }),
        tag,
        line: str(o.line, 300),
        tools: tools(o.tools),
        date: date(o.date),
        cover: cover(o.cover),
        body: blocks(o.body),
        fit: cleanFit(o.fit),
        ...writing(o),
      };
    }
    case "templates": {
      const priceNum = typeof o.price === "number" ? Math.round(o.price) : Number.NaN;
      const price = Number.isFinite(priceNum) && priceNum > 0 ? Math.min(priceNum, 100000) : null;
      const files = arr(o.files)
        .slice(0, 8)
        .flatMap((f) => {
          if (!isObj(f)) return [];
          const key = str(f.key, 200);
          if (!key) return [];
          if (key.includes("..") || key.startsWith("/") || !/^[\w./ ()-]+$/.test(key)) throw new ValidationError(`The file name "${key.slice(0, 40)}" has characters that aren't allowed.`);
          return [{ label: str(f.label, 80) || key.split("/").pop() || "Download", key }];
        });
      return {
        slug,
        name: str(o.name, 200, { required: true, label: "Name" }),
        what: str(o.what, 300),
        price,
        priceTbd: o.priceTbd === true && price !== null ? true : undefined,
        formats: [...new Set(arr(o.formats).filter((x): x is Format => FORMATS.includes(x as Format)))],
        cover: cover(o.cover),
        previews: arr(o.previews).slice(0, 6).map(cover),
        inside: lines(o.inside, 12, 200),
        whoFor: lines(o.whoFor, 8, 200),
        files,
        fit: cleanFit(o.fit),
        ...writing(o, { doc: false, top: false }),
        ...shopDetails(o),
        ...(cleanDoc(o.docAbove) ? { docAbove: cleanDoc(o.docAbove) } : {}),
        ...(cleanDoc(o.docBelow) ? { docBelow: cleanDoc(o.docBelow) } : {}),
      };
    }
  }
}
