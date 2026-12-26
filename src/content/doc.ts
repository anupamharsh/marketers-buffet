import type { Block } from "./types";
import { slugify } from "@/lib/text";

/*
 * Page text from the writing editor (round 2, step 4). It is the editor's own JSON
 * (Tiptap / ProseMirror): nodes with a type, attributes, children and marks.
 * The server keeps only the node types, attributes and marks listed in
 * src/lib/server/doc-clean.ts, and the site renders them with
 * src/components/article/Doc.tsx (React only, never raw HTML).
 */
export type MarkType = "bold" | "italic" | "underline" | "strike" | "code" | "highlight" | "link";
export type Mark = { type: MarkType; attrs?: { href?: string } };
export type DocNode = { type: string; attrs?: Record<string, unknown>; content?: DocNode[]; text?: string; marks?: Mark[] };
/** `attrs.arr` marks a text arranged freely (src/content/arrange.ts). */
export type Doc = { type: "doc"; content: DocNode[]; attrs?: Record<string, unknown> };

export const emptyDoc = (): Doc => ({ type: "doc", content: [{ type: "paragraph" }] });

// ── Old blocks → editor text ("Move existing posts across without losing formatting") ──

const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

/** The old inline markup (**bold**, `code`, [label](url)) as text nodes with marks. */
export function inline(text: string): DocNode[] {
  const out: DocNode[] = [];
  for (const part of text.replace(/\s*\n\s*/g, " ").split(TOKEN)) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) out.push({ type: "text", text: part.slice(2, -2), marks: [{ type: "bold" }] });
    else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) out.push({ type: "text", text: part.slice(1, -1), marks: [{ type: "code" }] });
    else {
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) out.push({ type: "text", text: link[1], marks: [{ type: "link", attrs: { href: link[2] } }] });
      else out.push({ type: "text", text: part });
    }
  }
  return out;
}

const para = (text: string): DocNode => {
  const c = inline(text);
  return c.length ? { type: "paragraph", content: c } : { type: "paragraph" };
};
const plainText = (text: string): DocNode[] => (text ? [{ type: "text", text }] : []);

function blockToNodes(b: Block): DocNode[] {
  switch (b.type) {
    case "p":
      return [para(b.text)];
    case "h2":
    case "h3":
      return [{ type: "heading", attrs: { level: b.type === "h2" ? 2 : 3 }, content: inline(b.text) }];
    case "image":
      return [{ type: "image", attrs: { src: b.src ?? null, alt: b.alt, caption: b.caption ?? null, size: "full" } }];
    case "beforeAfter":
      return [{ type: "beforeAfter", attrs: { before: { src: b.before.src ?? "", alt: b.before.alt, label: b.before.label ?? "" }, after: { src: b.after.src ?? "", alt: b.after.alt, label: b.after.label ?? "" } } }];
    case "video":
      return [{ type: "video", attrs: { url: b.url ?? "", title: b.title, caption: b.caption ?? "" } }];
    case "prompt":
      return [{ type: "prompt", attrs: { tool: b.tool ?? null, output: b.output ?? "" }, content: plainText(b.prompt) }];
    case "code":
      return [{ type: "codeBlock", attrs: { language: b.lang ?? null }, content: plainText(b.code) }];
    case "table":
      return [
        {
          type: "table",
          attrs: { caption: b.caption ?? "" },
          content: [
            { type: "tableRow", content: b.head.map((h) => ({ type: "tableHeader", content: [para(h)] })) },
            ...b.rows.map((r) => ({ type: "tableRow", content: b.head.map((_, j) => ({ type: "tableCell", content: [para(r[j] ?? "")] })) })),
          ],
        },
      ];
    case "quote":
      return [{ type: "blockquote", content: [para(b.text), ...(b.cite ? [para(`— ${b.cite}`)] : [])] }];
    case "list":
      return [{ type: b.ordered ? "orderedList" : "bulletList", content: b.items.map((i) => ({ type: "listItem", content: [para(i)] })) }];
    case "callout":
      return [{ type: "callout", attrs: { variant: "tip", title: b.title ?? "" }, content: [para(b.text)] }];
    // Flow charts, step cards and galleries keep their own look as a "kept as is" box.
    case "flow":
    case "steps":
    case "gallery":
      return [{ type: "legacy", attrs: { block: b } }];
  }
}

export function blocksToDoc(blocks: Block[]): Doc {
  const content = blocks.flatMap(blockToNodes);
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

// ── Reading the text back out ────────────────────────────────────────

export function nodeText(n: DocNode): string {
  if (n.type === "text") return n.text ?? "";
  if (n.type === "hardBreak") return "\n";
  const a = (n.attrs ?? {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  let extra = "";
  switch (n.type) {
    case "image":
      extra = s(a.caption);
      break;
    case "beforeAfter":
      extra = `${s((a.before as Record<string, unknown>)?.alt)} ${s((a.after as Record<string, unknown>)?.alt)}`;
      break;
    case "video":
      extra = `${s(a.title)} ${s(a.caption)}`;
      break;
    case "button":
    case "download":
      extra = s(a.label);
      break;
    case "prompt":
      extra = s(a.output);
      break;
    case "legacy":
      extra = legacyText(a.block as Block);
      break;
  }
  const inner = (n.content ?? []).map(nodeText).join(n.content?.some((c) => c.type !== "text" && c.type !== "hardBreak") ? " " : "");
  return [inner, extra].filter(Boolean).join(" ");
}

function legacyText(b: Block | undefined): string {
  if (!b) return "";
  if (b.type === "steps") return b.items.map((i) => `${i.title} ${i.text}`).join(" ");
  if (b.type === "flow") return b.steps.map((s) => s.label).join(" ");
  if (b.type === "gallery") return b.items.map((i) => i.alt).join(" ");
  return "";
}

/** Plain text of the whole page, for read time and search. */
export const docText = (d: Doc | undefined) => (d?.content ?? []).map(nodeText).join(" ");

/**
 * Heading ids, the same on the page and in its contents list: from the words,
 * with -2, -3 added when two headings have the same words.
 */
export function idMaker() {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = slugify(text) || "section";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

/** Headings (level 2 and 3) for the contents list. */
export function docHeadings(d: Doc | undefined) {
  const id = idMaker();
  const out: { id: string; text: string; level: number }[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "heading") {
      const text = nodeText(n).trim();
      const level = Number(n.attrs?.level) || 2;
      if (!text) return;
      const hid = id(text);
      if (level <= 3) out.push({ id: hid, text, level });
      return;
    }
    n.content?.forEach(walk);
  };
  d?.content.forEach(walk);
  return out;
}

/** Every node of the page, depth first. */
export function eachNode(d: Doc | undefined, fn: (n: DocNode) => void) {
  const walk = (n: DocNode) => {
    fn(n);
    n.content?.forEach(walk);
  };
  d?.content.forEach(walk);
}

/** Pictures in the page, with where they are, for the before-publishing checks. */
export function docPictures(d: Doc | undefined) {
  const out: { src: string; alt: string; where: string }[] = [];
  eachNode(d, (n) => {
    const a = (n.attrs ?? {}) as Record<string, unknown>;
    if (n.type === "image") out.push({ src: String(a.src ?? ""), alt: String(a.alt ?? ""), where: "Picture in the text" });
    if (n.type === "beforeAfter") {
      for (const side of ["before", "after"] as const) {
        const x = (a[side] ?? {}) as Record<string, unknown>;
        out.push({ src: String(x.src ?? ""), alt: String(x.alt ?? ""), where: `Before and after (${side})` });
      }
    }
  });
  return out;
}

/** Links in the page: text links, buttons and file downloads. */
export function docLinks(d: Doc | undefined) {
  const out: { href: string; text: string }[] = [];
  eachNode(d, (n) => {
    for (const m of n.marks ?? []) if (m.type === "link" && m.attrs?.href) out.push({ href: m.attrs.href, text: n.text ?? "" });
    if ((n.type === "button" || n.type === "download") && n.attrs?.href) out.push({ href: String(n.attrs.href), text: String(n.attrs.label ?? "") });
    if (n.type === "video" && n.attrs?.url) out.push({ href: String(n.attrs.url), text: String(n.attrs.title ?? "Video") });
  });
  return out;
}
