import type { Doc, DocNode } from "./doc";
import { nodeText } from "./doc";
import { contrast } from "./page-layout";

/*
 * Free layout for page text (sticker handoff, "Arranging everything freely").
 * Every top-level block can carry `attrs.lay`: its width, where it starts on the 12
 * columns, text position and size, background, spaces, layer, lock, phone settings.
 * Positions are kept in columns, never fixed pixels, so pages fit every screen.
 *
 * Reading order: the blocks' order in the text IS the phone order (Google and screen
 * readers read it). The desktop order is the same, unless the phone order was changed:
 * then `lay.d` holds each block's desktop place and the site uses CSS `order` on wide
 * screens only. A text without `attrs.arr` is a "Simple read" page, exactly as before.
 */

export type LayW = "narrow" | "text" | "half" | "wide" | "full" | "own";
export type Bg = "white" | "offwhite" | "yellow" | "lilac" | "mint" | "pink" | "blue" | "indigo";
export type Lay = {
  w?: LayW;
  /** Start column (1 to 12) and columns used (2 to 12), for Half and Own size. */
  c?: number;
  s?: number;
  /** Desktop order, only when the phone order was changed. */
  d?: number;
  al?: "left" | "center" | "right";
  ts?: "s" | "l";
  bg?: Bg;
  /** Space above and below, px (desktop; phones use three quarters). */
  sa?: number;
  sb?: number;
  /** Layer: forward and back. */
  z?: number;
  lk?: boolean;
  /** Placed anywhere (Alt): offset in px, desktop only. Stickers and pictures. */
  x?: number;
  y?: number;
  /** Phones: hide, or a smaller width (percent). */
  ph?: boolean;
  pw?: 50 | 75;
  /** Numbered step marker on a heading. */
  mk?: "step";
};
export type ArrMeta = { v: 1; name?: string; phone?: boolean };

export const BG: Record<Bg, { hex: string; label: string; dark?: boolean }> = {
  white: { hex: "#ffffff", label: "White" },
  offwhite: { hex: "#f7f5f0", label: "Off-white" },
  yellow: { hex: "#ffc72c", label: "Yellow" },
  lilac: { hex: "#d9c8ff", label: "Lilac" },
  mint: { hex: "#9fe8c0", label: "Mint" },
  pink: { hex: "#ff9ad5", label: "Pink" },
  blue: { hex: "#2b4bea", label: "Blue", dark: true },
  indigo: { hex: "#1a0b4b", label: "Indigo", dark: true },
};
export const INK = "#1a0b4b";
export const textOn = (bg: Bg) => (BG[bg].dark ? "#ffffff" : INK);

/** Widths. Preset widths sit centred on their own row; Half and Own size use columns. */
export const WIDTHS: { id: LayW; label: string; px?: number; span: number }[] = [
  { id: "narrow", label: "Narrow", px: 480, span: 5 },
  { id: "text", label: "Text", px: 680, span: 7 },
  { id: "wide", label: "Wide", px: 960, span: 10 },
  { id: "full", label: "Full", span: 12 },
  { id: "half", label: "Half", span: 6 },
  { id: "own", label: "Own size", span: 7 },
];
export const GRID = 1160;
export const GAP = 24;
export const COL = (GRID - 11 * GAP) / 12;
export const spanPx = (s: number) => s * COL + (s - 1) * GAP;
const centred = (s: number) => Math.floor((12 - s) / 2) + 1;
const clampInt = (v: unknown, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
};

export const isArranged = (d: Doc | undefined) => Boolean(d?.attrs?.arr);
export const metaOf = (d: Doc): ArrMeta | null => (d.attrs?.arr as ArrMeta | null | undefined) ?? null;

export const TEXTY = new Set(["paragraph", "bulletList", "orderedList", "taskList", "textbox"]);
const BOXY = new Set(["blockquote", "callout", "takeaways", "prompt", "codeBlock", "table", "details", "columns", "beforeAfter", "video", "download", "legacy", "image"]);
/** Stickers and pictures may overlap others and sit anywhere. */
export const FREE = new Set(["sticker", "image"]);

/** A block's layout with the defaults filled in. */
export function layOf(n: DocNode): Lay & { w: LayW } {
  const l = (n.attrs?.lay ?? null) as Lay | null;
  if (l?.w) return l as Lay & { w: LayW };
  if (n.type === "sticker") {
    const side = String(n.attrs?.side ?? "right");
    const base = side === "left" ? { c: 1, s: 3 } : side === "between" ? { c: 5, s: 4 } : { c: 10, s: 3 };
    return { ...l, w: "own", ...base, ...(side === "corner" ? { y: l?.y ?? -60 } : {}) };
  }
  return { ...l, w: "text" };
}

/** Columns a block covers on the 12-column grid. */
export function colsOf(l: Lay & { w: LayW }) {
  if (l.w === "half" || l.w === "own") {
    const s = clampInt(l.s, 1, 12) ?? (l.w === "half" ? 6 : 7);
    const c = Math.min(clampInt(l.c, 1, 12) ?? 1, 13 - s);
    return { c, s };
  }
  const s = WIDTHS.find((w) => w.id === l.w)?.span ?? 7;
  return { c: centred(s), s };
}

export function widthPx(l: Lay & { w: LayW }) {
  const p = WIDTHS.find((w) => w.id === l.w)?.px;
  if (p) return p;
  if (l.w === "full") return GRID;
  return spanPx(colsOf(l).s);
}

const FONT = { s: 17, n: 19, l: 22 } as const;
/** About how many characters fit in one line of the block on a computer. */
export function charsPerLine(n: DocNode) {
  const l = layOf(n);
  const pad = l.bg ? 56 : 0;
  return Math.round((widthPx(l) - pad) / (FONT[l.ts ?? "n"] * 0.48));
}

/** Desktop place of each block (index in the text → position on wide screens). */
export function deskRanks(doc: Doc): number[] {
  const content = doc.content;
  if (!metaOf(doc)?.phone) return content.map((_, i) => i);
  let prev = -1;
  const keys = content.map((n, i) => {
    const d = (n.attrs?.lay as Lay | undefined)?.d;
    const k = typeof d === "number" ? d : prev + 0.001 * (i + 1);
    prev = k;
    return { i, k };
  });
  const sorted = [...keys].sort((a, b) => a.k - b.k || a.i - b.i);
  const ranks = new Array<number>(content.length);
  sorted.forEach((x, r) => (ranks[x.i] = r));
  return ranks;
}

/** Indices in desktop order. */
export function deskOrder(doc: Doc) {
  const r = deskRanks(doc);
  return doc.content.map((_, i) => i).sort((a, b) => r[a] - r[b]);
}

/**
 * Rows on a computer, like the browser places them: a Half or Own-size block joins the
 * row of the block before it when it starts after that block ends.
 */
export function rowsOf(doc: Doc) {
  const rows: number[][] = [];
  let end = 13;
  for (const i of deskOrder(doc)) {
    const n = doc.content[i];
    const l = layOf(n);
    if (n.type === "sticker" && n.attrs?.show === "phone") continue;
    if (l.w !== "half" && l.w !== "own") {
      rows.push([i]);
      end = 13;
      continue;
    }
    const { c, s } = colsOf(l);
    if (c >= end && rows.length) rows[rows.length - 1].push(i);
    else rows.push([i]);
    end = c + s;
  }
  return rows;
}

export type Placed = { className: string; style: Record<string, string | number> };

/** Classes and CSS variables for each block of an arranged text (site and editor). */
export function placeAll(doc: Doc): Placed[] {
  const ranks = deskRanks(doc);
  const phone = Boolean(metaOf(doc)?.phone);
  const side = new Map<number, number>();
  for (const row of rowsOf(doc)) {
    if (row.length < 2) continue;
    const min = Math.min(...row.map((i) => colsOf(layOf(doc.content[i])).s));
    for (const i of row) side.set(i, Math.min(6, Math.max(2, min)));
  }
  return doc.content.map((n, i) => {
    const l = layOf(n);
    const kind = n.type === "heading" ? "head" : n.type === "sticker" ? "stk" : n.type === "image" ? "pic" : n.type === "spacer" ? "space" : BOXY.has(n.type) ? "box" : "text";
    const cls = ["lay", `lay-${l.w}`, `lay-k-${kind}`];
    const style: Record<string, string | number> = {};
    if (l.w === "half" || l.w === "own") {
      const { c, s } = colsOf(l);
      style["--c"] = c;
      style["--s"] = s;
    }
    if (side.has(i)) cls.push("lay-side", `lay-m${side.get(i)}`);
    if (phone) style["--d"] = ranks[i];
    if (l.bg && BG[l.bg]) cls.push("lay-bg", `lay-bg-${l.bg}`);
    if (l.ts) cls.push(`lay-ts-${l.ts}`);
    if (l.al && l.al !== "left") style.textAlign = l.al;
    if (typeof l.sa === "number") {
      style["--sa"] = `${l.sa}px`;
      style["--sap"] = `${Math.round(l.sa * 0.75)}px`;
    }
    if (typeof l.sb === "number") {
      style["--sb"] = `${l.sb}px`;
      style["--sbp"] = `${Math.round(l.sb * 0.75)}px`;
    }
    if (typeof l.z === "number" && l.z !== 0) style["--z"] = l.z + 1;
    if (FREE.has(n.type) && (l.x || l.y)) {
      style["--x"] = `${l.x ?? 0}px`;
      style["--y"] = `${l.y ?? 0}px`;
      cls.push("lay-free");
    }
    if (l.ph) cls.push("lay-ph-hide");
    if (l.pw) cls.push(`lay-pw-${l.pw}`);
    if (l.mk === "step") cls.push("lay-mk-step");
    return { className: cls.join(" "), style };
  });
}

// ── Changing blocks ─────────────────────────────────────────────────

export function setLay(n: DocNode, patch: Partial<Lay> | null): DocNode {
  const cur = (n.attrs?.lay ?? {}) as Lay;
  const next: Lay = patch === null ? {} : { ...cur, ...patch };
  for (const k of Object.keys(next) as (keyof Lay)[]) if (next[k] === undefined || next[k] === null) delete next[k];
  const attrs = { ...(n.attrs ?? {}) };
  if (Object.keys(next).length) attrs.lay = next;
  else delete attrs.lay;
  return { ...n, attrs };
}

/** Turns a preset width into its columns, so it can be moved or pulled. */
export function toOwn(n: DocNode): Lay {
  const l = layOf(n);
  if (l.w === "own" || l.w === "half") return { w: l.w, ...colsOf(l) };
  return { w: "own", ...colsOf(l) };
}

export const arranged = (doc: Doc, meta?: Partial<ArrMeta>): Doc => ({ ...doc, attrs: { ...(doc.attrs ?? {}), arr: { ...(metaOf(doc) ?? { v: 1 }), ...meta } } });

/** Gives every block its desktop place before the phone order changes. */
export function freezeDesk(doc: Doc): Doc {
  const r = deskRanks(doc);
  return arranged({ ...doc, content: doc.content.map((n, i) => setLay(n, { d: r[i] })) }, { phone: true });
}

/** Phone order back to the desktop order. */
export function samePhoneOrder(doc: Doc): Doc {
  const order = deskOrder(doc);
  const meta = { ...(metaOf(doc) ?? { v: 1 as const }) };
  delete meta.phone;
  return { ...doc, attrs: { ...(doc.attrs ?? {}), arr: meta }, content: order.map((i) => setLay(doc.content[i], { d: undefined })) };
}

/** Moves block `from` to desktop position `to` (index in desktop order). */
export function moveDesk(doc: Doc, from: number, to: number): Doc {
  const order = deskOrder(doc).filter((i) => i !== from);
  order.splice(Math.max(0, Math.min(order.length, to)), 0, from);
  if (!metaOf(doc)?.phone) return { ...doc, content: order.map((i) => doc.content[i]) };
  const content = doc.content.map((n, i) => setLay(n, { d: order.indexOf(i) }));
  return { ...doc, content };
}

/** Moves block `from` to phone position `to`. Desktop stays as it is. */
export function movePhone(doc: Doc, from: number, to: number): Doc {
  const d = metaOf(doc)?.phone ? doc : freezeDesk(doc);
  const content = [...d.content];
  const [n] = content.splice(from, 1);
  content.splice(Math.max(0, Math.min(content.length, to)), 0, n);
  return { ...d, content };
}

// ── Names for the phone order list ──────────────────────────────────

export function blockLabel(n: DocNode, stickerName?: (id: string) => string | undefined) {
  const t = nodeText(n).trim();
  const short = (s: string) => (s.length > 34 ? `${s.slice(0, 32)}…` : s);
  switch (n.type) {
    case "heading":
      return `Heading${t ? `: ${short(t)}` : ""}`;
    case "paragraph":
      return t ? `Text: ${short(t)}` : "Empty line";
    case "textbox":
      return `Text box${t ? `: ${short(t)}` : ""}`;
    case "bulletList":
    case "orderedList":
    case "taskList":
      return "List";
    case "image":
      return `Picture${n.attrs?.alt ? `: ${short(String(n.attrs.alt))}` : ""}`;
    case "blockquote":
      return "Yellow quote";
    case "callout":
      return "Callout";
    case "sticker":
      return `Sticker: ${short(stickerName?.(String(n.attrs?.sticker)) ?? "sticker")}`;
    case "spacer":
      return "Empty space";
    case "button":
      return `Button: ${short(String(n.attrs?.label ?? ""))}`;
    case "prompt":
      return "Prompt box";
    case "codeBlock":
      return "Code box";
    case "table":
      return "Table";
    case "video":
      return "Video";
    case "columns":
      return "Two columns";
    case "beforeAfter":
      return "Before and after";
    case "takeaways":
      return "Key takeaways";
    case "download":
      return "File download";
    case "details":
      return "Opens on click";
    case "horizontalRule":
      return "Divider";
    default:
      return "Box";
  }
}

// ── Ready layouts ───────────────────────────────────────────────────

const lay = (n: DocNode, l: Lay) => setLay(setLay(n, null), l);
const isPic = (n: DocNode) => n.type === "image";
const isQuoteish = (n: DocNode) => n.type === "blockquote" || n.type === "callout" || n.type === "takeaways";
const textbox = (nodes: DocNode[], l: Lay): DocNode => ({ type: "textbox", attrs: { lay: l }, content: nodes });

/** Text and pictures without any layout: text boxes opened up, settings removed. */
function plain(doc: Doc): DocNode[] {
  return doc.content.flatMap((n) => (n.type === "textbox" ? (n.content ?? []) : [n])).map((n) => setLay(n, null));
}

export type Ready = { id: string; name: string; hint: string; apply: (doc: Doc) => Doc };
const done = (content: DocNode[], name: string): Doc => ({ type: "doc", attrs: { arr: { v: 1, name } }, content: content.length ? content : [{ type: "paragraph" }] });

export const READY: Ready[] = [
  { id: "simple", name: "Simple read", hint: "Opinions, short posts", apply: (d) => ({ type: "doc", content: plain(d) }) },
  {
    id: "teardown",
    name: "Teardown",
    hint: "One picture, taken apart",
    apply: (d) => {
      const c = plain(d);
      const i = c.findIndex(isPic);
      if (i < 0) return done(c, "teardown");
      let j = i + 1;
      while (j < c.length && j - i <= 5 && (TEXTY.has(c[j].type) || c[j].type === "heading")) j++;
      const group = c.slice(i + 1, j);
      const out = c.map((n, k) => (k !== i && isPic(n) ? lay(n, { w: "wide" }) : n));
      out[i] = lay(c[i], { w: "own", c: 1, s: 7 });
      if (group.length) out.splice(i + 1, group.length, textbox(group, { w: "own", c: 8, s: 5 }));
      return done(out, "teardown");
    },
  },
  {
    id: "steps",
    name: "Step by step",
    hint: "Automations",
    apply: (d) => done(plain(d).map((n) => (n.type === "heading" && Number(n.attrs?.level ?? 2) <= 3 ? lay(n, { w: "text", mk: "step" }) : n)), "steps"),
  },
  {
    id: "beforeafter",
    name: "Before and after",
    hint: "Copy lessons",
    apply: (d) => {
      const c = plain(d).map((n) => (n.type === "beforeAfter" ? lay(n, { w: "wide" }) : n));
      const a = c.findIndex(isPic);
      const b = a < 0 ? -1 : c.findIndex((n, k) => k > a && isPic(n));
      if (a >= 0 && b > 0) {
        const [second] = c.splice(b, 1);
        c.splice(a + 1, 0, second);
        c[a] = lay(c[a], { w: "half", c: 1, s: 6 });
        c[a + 1] = lay(c[a + 1], { w: "half", c: 7, s: 6 });
      }
      return done(c, "beforeafter");
    },
  },
  {
    id: "bigstory",
    name: "Big story",
    hint: "Case studies",
    apply: (d) => {
      const c = plain(d).map((n) => (isPic(n) || isQuoteish(n) ? lay(n, { w: "wide" }) : n));
      const first = c.findIndex((n) => n.type === "heading" || (n.type === "paragraph" && nodeText(n).trim()));
      if (first >= 0) c[first] = lay(c[first], { w: "full", bg: "blue", ts: "l" });
      return done(c, "bigstory");
    },
  },
  {
    id: "twocols",
    name: "Two columns",
    hint: "Lists, comparisons",
    apply: (d) => {
      const c = plain(d);
      const out: DocNode[] = [];
      let run: DocNode[] = [];
      const flush = () => {
        if (run.length >= 2) {
          const half = Math.ceil(run.length / 2);
          out.push(textbox(run.slice(0, half), { w: "half", c: 1, s: 6 }), textbox(run.slice(half), { w: "half", c: 7, s: 6 }));
        } else out.push(...run);
        run = [];
      };
      for (const n of c) {
        if (TEXTY.has(n.type)) run.push(n);
        else {
          flush();
          out.push(isQuoteish(n) ? lay(n, { w: "wide" }) : n);
        }
      }
      flush();
      return done(out, "twocols");
    },
  },
  {
    id: "template",
    name: "Template shop",
    hint: "Template pages",
    apply: (d) => {
      const c = plain(d);
      const i = c.findIndex(isPic);
      if (i < 0) return done(c, "template");
      let j = i + 1;
      while (j < c.length && j - i <= 6 && (TEXTY.has(c[j].type) || c[j].type === "heading" || c[j].type === "button")) j++;
      const group = c.slice(i + 1, j);
      c[i] = lay(c[i], { w: "own", c: 1, s: 5 });
      if (group.length) c.splice(i + 1, group.length, textbox(group, { w: "own", c: 7, s: 6 }));
      return done(c, "template");
    },
  },
  { id: "blank", name: "Blank", hint: "Start from nothing", apply: (d) => done(plain(d), "blank") },
];

// ── Own layouts ─────────────────────────────────────────────────────

export type OwnPattern = { items: { t: string; lay: Lay }[]; phone?: boolean };
const typeKey = (n: DocNode) => (n.type === "heading" ? "heading" : n.type === "image" ? "picture" : n.type === "sticker" ? "sticker" : n.type === "textbox" ? "textbox" : TEXTY.has(n.type) ? "text" : n.type === "spacer" ? "space" : "box");

export function patternOf(doc: Doc): OwnPattern {
  return { items: doc.content.map((n) => ({ t: typeKey(n), lay: (() => { const l = { ...((n.attrs?.lay ?? {}) as Lay) }; delete l.d; return l; })() })) };
}

/** Puts a saved layout on this text: the 1st picture gets the 1st picture's place, and so on. */
export function applyPattern(doc: Doc, p: OwnPattern, name: string): Doc {
  const byType = new Map<string, Lay[]>();
  for (const it of p.items) byType.set(it.t, [...(byType.get(it.t) ?? []), it.lay]);
  const seen = new Map<string, number>();
  const content = doc.content.map((n) => {
    const t = typeKey(n);
    const k = seen.get(t) ?? 0;
    seen.set(t, k + 1);
    const list = byType.get(t) ?? [];
    const l = list[k] ?? (t === "text" || t === "heading" ? list[list.length - 1] : undefined);
    return lay(n, l ?? {});
  });
  return { ...doc, attrs: { arr: { v: 1, name } }, content };
}

// ── Reading check ───────────────────────────────────────────────────

export type Check = { id: string; ok: boolean; title: string; detail?: string; at: number[]; fix?: (d: Doc) => Doc };
const wordsOf = (n: DocNode) => nodeText(n).split(/\s+/).filter(Boolean).length;
const paragraphsIn = (n: DocNode): DocNode[] => (n.type === "paragraph" ? [n] : n.type === "textbox" ? (n.content ?? []).filter((k) => k.type === "paragraph") : []);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Compares the page with the reading standards. It informs; it never blocks publishing. */
export function readingCheck(doc: Doc): Check[] {
  const c = doc.content;
  const out: Check[] = [];
  const map = (fn: (n: DocNode, i: number) => DocNode) => (d: Doc): Doc => ({ ...d, content: d.content.map(fn) });

  // Long lines
  const long = c.map((n, i) => (TEXTY.has(n.type) && charsPerLine(n) > 75 ? i : -1)).filter((i) => i >= 0);
  const most = Math.max(0, ...long.map((i) => charsPerLine(c[i])));
  out.push({
    id: "lines",
    ok: !long.length,
    title: long.length ? "Lines are too long" : "Lines are easy to read",
    detail: long.length ? `${most} characters. Up to 75 is easy to read.` : undefined,
    at: long,
    fix: map((n, i) => {
      if (!long.includes(i)) return n;
      const l = layOf(n);
      if (l.w !== "own" && l.w !== "half") return setLay(n, { w: "text", c: undefined, s: undefined });
      let { s } = colsOf(l);
      while (s > 2 && charsPerLine(setLay(n, { s })) > 75) s--;
      return setLay(n, { w: "own", s });
    }),
  });

  // Walls of text
  const walls: { i: number; w: number }[] = [];
  c.forEach((n, i) => paragraphsIn(n).forEach((p) => wordsOf(p) > 60 && walls.push({ i, w: wordsOf(p) })));
  out.push({
    id: "walls",
    ok: !walls.length,
    title: walls.length ? plural(walls.length, "One paragraph is a wall", `${walls.length} paragraphs are walls`) : "Paragraphs are a good length",
    detail: walls.length ? `${Math.max(...walls.map((w) => w.w))} words. Split it after 60.` : undefined,
    at: [...new Set(walls.map((w) => w.i))],
  });

  // Long centred text
  const centred = c
    .map((n, i) => {
      const al = layOf(n).al ?? (n.attrs?.textAlign as string | undefined);
      if (al !== "center" || !TEXTY.has(n.type)) return -1;
      const lines = (nodeText(n).length || 1) / Math.max(20, charsPerLine(n));
      return lines > 3 ? i : -1;
    })
    .filter((i) => i >= 0);
  out.push({
    id: "centre",
    ok: !centred.length,
    title: centred.length ? "Long text is centred" : "Centred text is short",
    detail: centred.length ? "Left aligned text reads faster." : undefined,
    at: centred,
    fix: map((n, i) => {
      if (!centred.includes(i)) return n;
      const m = setLay(n, { al: undefined });
      const strip = (k: DocNode): DocNode => {
        const a = { ...(k.attrs ?? {}) };
        delete a.textAlign;
        return { ...k, attrs: a, ...(k.content && k.type === "textbox" ? { content: k.content.map(strip) } : {}) };
      };
      return strip(m);
    }),
  });

  // Subheadings every 200 to 300 words
  let run = 0;
  let runStart = -1;
  let gap: { at: number; words: number } | null = null;
  c.forEach((n, i) => {
    if (n.type === "heading") {
      run = 0;
      runStart = -1;
      return;
    }
    const w = wordsOf(n);
    if (!w || n.type === "sticker") return;
    if (runStart < 0) runStart = i;
    run += w;
    if (run > 300 && (!gap || run > gap.words)) gap = { at: runStart, words: run };
  });
  const g = gap as { at: number; words: number } | null;
  out.push({
    id: "subheads",
    ok: !g,
    title: g ? "A long stretch has no subheading" : "Subheadings are well spaced",
    detail: g ? `${g.words} words without a heading. Add one every 200 to 300 words.` : undefined,
    at: g ? [g.at] : [],
  });

  // Heading order
  const jumps: number[] = [];
  let level = 1;
  c.forEach((n, i) => {
    if (n.type !== "heading") return;
    const l = Number(n.attrs?.level ?? 2);
    if (l > level + 1) jumps.push(i);
    level = Math.min(l, level + 1);
  });
  out.push({
    id: "order",
    ok: !jumps.length,
    title: jumps.length ? "A heading skips a level" : "Headings are in order",
    detail: jumps.length ? "For example a Heading 4 straight after a Heading 2." : undefined,
    at: jumps,
    fix: (d) => {
      let lv = 1;
      return {
        ...d,
        content: d.content.map((n) => {
          if (n.type !== "heading") return n;
          const l = Math.min(Number(n.attrs?.level ?? 2), lv + 1);
          lv = l;
          return { ...n, attrs: { ...(n.attrs ?? {}), level: Math.max(2, l) } };
        }),
      };
    },
  });

  // Colours
  const weak = c.map((n, i) => {
    const bg = layOf(n).bg;
    return bg && BG[bg] && contrast(textOn(bg), BG[bg].hex) < 4.5 ? i : -1;
  }).filter((i) => i >= 0);
  out.push({
    id: "colour",
    ok: !weak.length,
    title: weak.length ? "Text sits on a weak colour" : "Colours are easy to read",
    detail: weak.length ? "Contrast under 4.5 to 1." : undefined,
    at: weak,
    fix: map((n, i) => (weak.includes(i) ? setLay(n, { bg: undefined }) : n)),
  });

  // Pictures without words
  const noAlt: number[] = [];
  c.forEach((n, i) => {
    const pics: DocNode[] = [];
    const walk = (k: DocNode) => (k.type === "image" ? pics.push(k) : k.content?.forEach(walk));
    walk(n);
    if (pics.some((p) => p.attrs?.src && !String(p.attrs?.alt ?? "").trim())) noAlt.push(i);
  });
  out.push({
    id: "alt",
    ok: !noAlt.length,
    title: noAlt.length ? `${noAlt.length} ${plural(noAlt.length, "picture has", "pictures have")} no words for screen readers` : "All pictures have words for screen readers",
    detail: noAlt.length ? "In Write, click the picture, then add its alt text." : undefined,
    at: noAlt,
  });

  // Too close together
  const close = c.map((n, i) => (i > 0 && typeof layOf(n).sa === "number" && (layOf(n).sa as number) < 12 ? i : -1)).filter((i) => i >= 0);
  out.push({
    id: "close",
    ok: !close.length,
    title: close.length ? "Blocks are too close together" : "Space between blocks is fine",
    detail: close.length ? "Less than 12px between them." : undefined,
    at: close,
    fix: map((n, i) => (close.includes(i) ? setLay(n, { sa: undefined }) : n)),
  });

  // Very large pictures
  const big = c.map((n, i) => (n.type === "image" && (Number(n.attrs?.w) > 2600 || Number(n.attrs?.h) > 2600) ? i : -1)).filter((i) => i >= 0);
  if (big.length) out.push({ id: "big", ok: false, title: plural(big.length, "A picture is very large", `${big.length} pictures are very large`), detail: "Over 2600px. A smaller copy loads faster on phones.", at: big });

  // Phones
  const small = c.map((n, i) => (layOf(n).ts === "s" ? i : -1)).filter((i) => i >= 0);
  const wideTables = c.map((n, i) => (n.type === "table" && (n.content?.[0]?.content?.length ?? 0) > 4 ? i : -1)).filter((i) => i >= 0);
  const halfText = c.map((n, i) => (TEXTY.has(n.type) && layOf(n).pw === 50 ? i : -1)).filter((i) => i >= 0);
  const phoneBad = [...small, ...wideTables, ...halfText];
  out.push({
    id: "phone",
    ok: !phoneBad.length,
    title: phoneBad.length ? (small.length ? "Words too small to read on a phone" : wideTables.length ? "A table is wider than a phone" : "Text is too narrow on phones") : "Phone view is fine",
    detail: phoneBad.length ? (small.length ? "Small text drops under 16px on phones." : wideTables.length ? "More than 4 columns. Readers will scroll it sideways." : "Half width leaves about 20 characters a line.") : undefined,
    at: phoneBad,
    fix: small.length || halfText.length ? map((n, i) => (small.includes(i) ? setLay(n, { ts: undefined }) : halfText.includes(i) ? setLay(n, { pw: undefined }) : n)) : undefined,
  });

  return out;
}

/** Fix all: layout only, never the words. */
export function fixAll(doc: Doc) {
  let d = doc;
  for (const ch of readingCheck(doc)) if (!ch.ok && ch.fix) d = ch.fix(d);
  return d;
}

/** Tidy up: blocks onto the nearest columns, spaces evened out, small nudges removed. */
export function tidy(doc: Doc): Doc {
  return {
    ...doc,
    content: doc.content.map((n) => {
      const l = layOf(n);
      const p: Partial<Lay> = { sa: undefined, sb: undefined };
      for (const k of ["x", "y"] as const) {
        const v = l[k];
        if (typeof v === "number") p[k] = Math.abs(v) < 16 ? undefined : Math.round(v / 8) * 8;
      }
      if ((l.w === "own" || l.w === "half") && n.type !== "sticker") {
        const { c, s } = colsOf(l);
        const preset = WIDTHS.find((w) => w.px && w.span === s && centred(s) === c) ?? (s === 12 ? WIDTHS.find((w) => w.id === "full") : undefined);
        if (preset) Object.assign(p, { w: preset.id, c: undefined, s: undefined });
        else if (s === 6 && (c === 1 || c === 7)) Object.assign(p, { w: "half", c, s });
        else Object.assign(p, { c, s });
      }
      return setLay(n, p);
    }),
  };
}

/** Clean `attrs.lay` from the editor (server and client use the same rules). */
export function cleanLay(v: unknown): Lay | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const out: Lay = {};
  if (WIDTHS.some((w) => w.id === o.w)) out.w = o.w as LayW;
  const c = clampInt(o.c, 1, 12);
  const s = clampInt(o.s, 1, 12);
  if (out.w === "half" || out.w === "own") {
    out.s = s ?? (out.w === "half" ? 6 : 7);
    out.c = Math.min(c ?? 1, 13 - out.s);
  }
  const d = clampInt(o.d, 0, 5000);
  if (d !== undefined) out.d = d;
  if (o.al === "center" || o.al === "right" || o.al === "left") out.al = o.al;
  if (o.ts === "s" || o.ts === "l") out.ts = o.ts;
  if (typeof o.bg === "string" && o.bg in BG) out.bg = o.bg as Bg;
  const sa = clampInt(o.sa, 0, 240);
  const sb = clampInt(o.sb, 0, 240);
  if (sa !== undefined) out.sa = sa;
  if (sb !== undefined) out.sb = sb;
  const z = clampInt(o.z, -3, 5);
  if (z) out.z = z;
  if (o.lk === true) out.lk = true;
  const x = clampInt(o.x, -600, 600);
  const y = clampInt(o.y, -600, 600);
  if (x) out.x = x;
  if (y) out.y = y;
  if (o.ph === true) out.ph = true;
  if (o.pw === 50 || o.pw === 75) out.pw = o.pw;
  if (o.mk === "step") out.mk = "step";
  return Object.keys(out).length ? out : null;
}

export function cleanArr(v: unknown): ArrMeta | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const out: ArrMeta = { v: 1 };
  if (typeof o.name === "string" && /^[\w -]{1,40}$/.test(o.name)) out.name = o.name;
  if (o.phone === true) out.phone = true;
  return out;
}
