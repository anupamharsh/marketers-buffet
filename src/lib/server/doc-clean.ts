import "server-only";
import type { Doc, DocNode, Mark, MarkType } from "@/content/doc";
import { TOOLS } from "@/content/tools";
import { cleanBlock, str, url } from "./validate";
import { cleanArr, cleanLay } from "@/content/arrange";

/*
 * Server check for page text from the writing editor. Only the node types, attributes
 * and marks below are kept; anything else (pasted styles, unknown nodes, unsafe links)
 * is dropped. The site renders the result with React components, never as raw HTML.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

const MAX_NODES = 40_000;
const MAX_DEPTH = 40;

/** Links: same-site paths, #anchors, https and mailto. Anything else is not a link. */
export function cleanHref(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim().slice(0, 1000) : "";
  if (!s) return null;
  if (/^#[\w-]{1,80}$/.test(s)) return s;
  if (/^mailto:[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/i.test(s)) return s;
  try {
    return url(s, { allowEmpty: false });
  } catch {
    return null;
  }
}

/** Pictures must live on the site or in its own storage (pasted pictures are copied there first). */
export function ownImage(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) return null;
  if (s.startsWith("/") && !s.startsWith("//")) return s.slice(0, 500);
  try {
    const u = new URL(s);
    if (u.protocol === "https:" && u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/")) return u.toString();
  } catch {}
  return null;
}

const ALIGN = ["left", "center", "right"];
const align = (a: Obj) => (ALIGN.includes(a.textAlign as string) && a.textAlign !== "left" ? { textAlign: a.textAlign } : {});
const int = (v: unknown, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
};
const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

function side(v: unknown) {
  const o = isObj(v) ? v : {};
  return { src: ownImage(o.src) ?? "", alt: str(o.alt, 200), label: str(o.label, 40) };
}

/** Attributes per node type. Returning null drops the node. */
const ATTRS: Record<string, (a: Obj) => Obj | null> = {
  paragraph: align,
  heading: (a) => ({ level: int(a.level, 2, 4) ?? 2, ...align(a) }),
  bulletList: () => ({}),
  orderedList: (a) => ({ start: int(a.start, 1, 9999) ?? 1 }),
  listItem: () => ({}),
  taskList: () => ({}),
  taskItem: (a) => ({ checked: a.checked === true }),
  blockquote: () => ({}),
  codeBlock: (a) => ({ language: str(a.language, 20) || null }),
  horizontalRule: () => ({}),
  hardBreak: () => ({}),
  table: (a) => ({ caption: str(a.caption, 200) }),
  tableRow: () => ({}),
  tableHeader: (a) => cell(a),
  tableCell: (a) => cell(a),
  image: (a) => ({
    src: ownImage(a.src),
    alt: str(a.alt, 200),
    caption: str(a.caption, 300) || null,
    size: pick(a.size, ["small", "medium", "full"] as const, "full"),
    w: int(a.w, 1, 20000) ?? null,
    h: int(a.h, 1, 20000) ?? null,
  }),
  prompt: (a) => ({ tool: typeof a.tool === "string" && a.tool in TOOLS ? a.tool : null, output: str(a.output, 6000) }),
  callout: (a) => ({ variant: pick(a.variant, ["tip", "warning", "example"] as const, "tip"), title: str(a.title, 120) }),
  takeaways: () => ({}),
  beforeAfter: (a) => ({ before: side(a.before), after: side(a.after) }),
  button: (a) => {
    const href = cleanHref(a.href);
    return { label: str(a.label, 80) || "Read more", href: href ?? "", variant: pick(a.variant, ["main", "second"] as const, "main") };
  },
  download: (a) => {
    const href = cleanHref(a.href);
    return { label: str(a.label, 120) || "Download", href: href ?? "", note: str(a.note, 120) };
  },
  video: (a) => {
    const u = cleanHref(a.url);
    return { url: u && /^https:\/\//.test(u) ? u : "", title: str(a.title, 160) || "Video", caption: str(a.caption, 300) };
  },
  columns: () => ({}),
  column: () => ({}),
  details: (a) => ({ open: a.open === true }),
  detailsSummary: () => ({}),
  detailsContent: () => ({}),
  // A placed sticker: points to the library by id; the picture itself is never copied here.
  sticker: (a) => {
    const id = str(a.sticker, 60);
    if (!/^[\w-]{1,60}$/.test(id)) return null;
    const n = (v: unknown, min: number, max: number, d: number) => int(v, min, max) ?? d;
    const href = cleanHref(a.href);
    const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(str(v, 10)) ? str(v, 10) : "");
    return {
      sticker: id,
      side: pick(a.side, ["right", "left", "between", "corner"] as const, "right"),
      w: n(a.w, 80, 280, 220),
      mw: n(a.mw, 60, 280, 150),
      tilt: n(a.tilt, -10, 10, 4),
      show: pick(a.show, ["both", "desktop", "phone"] as const, "both"),
      move: pick(a.move, ["pop", "still", "wobble"] as const, "pop"),
      href: href ?? "",
      from: date(a.from),
      until: date(a.until),
      ms: pick(a.ms, ["right", "left", "center"] as const, "right"),
    };
  },
  // Free layout: a text box holds several blocks as one; empty space has a height.
  textbox: () => ({}),
  spacer: (a) => ({ h: int(a.h, 8, 400) ?? 40 }),
  legacy: (a) => {
    const b = cleanBlock(a.block);
    return b && (b.type === "flow" || b.type === "steps" || b.type === "gallery") ? { block: b } : null;
  },
};

function cell(a: Obj) {
  const widths = Array.isArray(a.colwidth) ? a.colwidth.map((w) => int(w, 20, 2000)).filter((w): w is number => w !== undefined).slice(0, 8) : null;
  return { colspan: int(a.colspan, 1, 8) ?? 1, rowspan: int(a.rowspan, 1, 60) ?? 1, colwidth: widths?.length ? widths : null };
}

/** Nodes that hold no children. */
const LEAF = new Set(["horizontalRule", "hardBreak", "image", "beforeAfter", "button", "download", "video", "legacy", "sticker", "spacer"]);
/** Nodes that must not be left empty: they get an empty paragraph. */
const NEEDS_BLOCK = new Set(["listItem", "taskItem", "blockquote", "tableHeader", "tableCell", "callout", "takeaways", "column", "detailsContent", "textbox"]);

const MARKS: MarkType[] = ["bold", "italic", "underline", "strike", "code", "highlight", "link"];

function marks(v: unknown): Mark[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: Mark[] = [];
  for (const m of v.slice(0, 8)) {
    if (!isObj(m) || !MARKS.includes(m.type as MarkType) || out.some((x) => x.type === m.type)) continue;
    if (m.type === "link") {
      const href = cleanHref(isObj(m.attrs) ? m.attrs.href : null);
      if (href) out.push({ type: "link", attrs: { href } });
    } else out.push({ type: m.type as MarkType });
  }
  return out.length ? out : undefined;
}

export function cleanDoc(raw: unknown): Doc | undefined {
  if (!isObj(raw) || raw.type !== "doc" || !Array.isArray(raw.content)) return undefined;
  let count = 0;
  const node = (v: unknown, depth: number): DocNode | null => {
    if (!isObj(v) || typeof v.type !== "string" || ++count > MAX_NODES || depth > MAX_DEPTH) return null;
    if (v.type === "text") {
      const text = typeof v.text === "string" ? v.text.replace(/\r\n?/g, "\n").slice(0, 20000) : "";
      if (!text) return null;
      const m = marks(v.marks);
      return m ? { type: "text", text, marks: m } : { type: "text", text };
    }
    const attrsOf = ATTRS[v.type];
    if (!attrsOf) return null;
    const attrs = attrsOf(isObj(v.attrs) ? v.attrs : {});
    if (!attrs) return null;
    const out: DocNode = { type: v.type };
    // Layout settings belong to the page's top-level blocks only.
    const lay = depth === 1 && isObj(v.attrs) ? cleanLay(v.attrs.lay) : null;
    if (lay) attrs.lay = lay;
    if (Object.keys(attrs).length) out.attrs = attrs;
    if (LEAF.has(v.type)) return out;
    const kids = (Array.isArray(v.content) ? v.content : []).map((c) => node(c, depth + 1)).filter((c): c is DocNode => c !== null);
    if (kids.length) out.content = kids;
    else if (NEEDS_BLOCK.has(v.type)) out.content = [{ type: "paragraph" }];
    if (v.type === "table" || v.type === "tableRow" || v.type === "bulletList" || v.type === "orderedList" || v.type === "taskList" || v.type === "columns") {
      if (!kids.length) return null;
    }
    return out;
  };
  const content = raw.content.map((c) => node(c, 1)).filter((c): c is DocNode => c !== null);
  const arr = isObj(raw.attrs) ? cleanArr(raw.attrs.arr) : null;
  return { type: "doc", ...(arr ? { attrs: { arr } } : {}), content: content.length ? content : [{ type: "paragraph" }] };
}
