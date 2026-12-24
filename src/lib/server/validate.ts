import "server-only";
import { TOOLS, type ToolId } from "@/content/tools";
import { cleanFit } from "@/content/for-you";
import { AI_TAGS, BLOG_TAGS, type AiEdge, type Automation, type Block, type Cover, type Format, type Kind, type Post, type Shape, type Template } from "@/content/types";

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

function cover(v: unknown): Cover {
  const o = isObj(v) ? v : {};
  const shape = SHAPES.includes(o.shape as Shape) ? (o.shape as Shape) : "dots";
  const out: Cover = { shape };
  if (isObj(o.image) && typeof o.image.src === "string" && o.image.src) {
    out.image = { src: url(o.image.src, { allowEmpty: false }), alt: str(o.image.alt, 200) || "Cover image" };
  }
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

function block(raw: unknown): Block | null {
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
    .map(block)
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
        seoDescription: str(o.seoDescription, 300) || undefined,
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
        previews: arr(o.previews).slice(0, 4).map(cover),
        inside: lines(o.inside, 12, 200),
        whoFor: lines(o.whoFor, 8, 200),
        files,
        fit: cleanFit(o.fit),
      };
    }
  }
}
