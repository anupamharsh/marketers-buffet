"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Doc, DocNode } from "@/content/doc";
import {
  BG,
  COL,
  FREE,
  GAP,
  GRID,
  READY,
  TEXTY,
  WIDTHS,
  applyPattern,
  arranged,
  blockLabel,
  charsPerLine,
  colsOf,
  deskOrder,
  deskRanks,
  fixAll,
  layOf,
  metaOf,
  movePhone,
  moveDesk,
  patternOf,
  placeAll,
  readingCheck,
  samePhoneOrder,
  setLay,
  tidy,
  toOwn,
  type Bg,
  type Lay,
  type OwnPattern,
} from "@/content/arrange";
import { STICKER_DEFAULTS } from "@/content/sticker-lib";
import { docCtx, node as renderNode } from "@/components/article/Doc";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";
import { fail, useAdminApi } from "../kit";
import { PictureDialog } from "../pictures/PictureDialog";
import { StickerPicker, useStickerLib } from "../stickers/lib";

/*
 * Arrange view (sticker handoff, "Arranging everything freely"). The same text as
 * Write, drawn with the site's own layout. Drag a block to move it; pull its sides to
 * change the width. Blocks snap to the 12 columns; Alt places a sticker or picture
 * anywhere. Phone view: one column, drag to change the order. Desktop stays as it is.
 */

const PAD = 48;
type Mode = "desktop" | "phone";
type Drag = {
  i: number;
  lastX: number;
  kind: "move" | "l" | "r";
  x0: number;
  y0: number;
  grabX: number;
  start: Doc;
  moved: boolean;
  free: boolean;
};
type Ghost = { x: number; y: number; w: number; label: string; lines: number[]; at: number; c: number; s: number } | null;

const p = (text: string): DocNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const PALETTE: { id: string; label: string; glyph: ReactNode; make?: () => DocNode }[] = [
  { id: "textbox", label: "Text box", glyph: <b className="text-[1.3rem] leading-none">T</b>, make: () => ({ type: "textbox", content: [{ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "A short title" }] }, p("Write the words here, or in Write.")] }) },
  { id: "heading", label: "Heading", glyph: <b className="text-[1.3rem] leading-none">H</b>, make: () => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "New heading" }] }) },
  { id: "picture", label: "Picture", glyph: <Icon name="photo" size={22} /> },
  { id: "quote", label: "Quote", glyph: <Icon name="message-circle" size={22} />, make: () => ({ type: "blockquote", content: [p("A line worth remembering.")] }) },
  { id: "callout", label: "Callout", glyph: <Icon name="bolt" size={22} />, make: () => ({ type: "callout", attrs: { variant: "tip", title: "" }, content: [p("A tip for the reader.")] }) },
  { id: "button", label: "Button", glyph: <Icon name="arrow-right" size={22} />, make: () => ({ type: "button", attrs: { label: "Read more", href: "/", variant: "main" } }) },
  {
    id: "table",
    label: "Table",
    glyph: <Icon name="layout-grid" size={22} />,
    make: () => ({
      type: "table",
      attrs: { caption: "" },
      content: [
        { type: "tableRow", content: ["One", "Two", "Three"].map((t) => ({ type: "tableHeader", content: [p(t)] })) },
        { type: "tableRow", content: ["", "", ""].map(() => ({ type: "tableCell", content: [{ type: "paragraph" }] })) },
      ],
    }),
  },
  { id: "video", label: "Video", glyph: <Icon name="player-play" size={22} />, make: () => ({ type: "video", attrs: { url: "", title: "Video", caption: "" } }) },
  { id: "prompt", label: "Prompt", glyph: <Icon name="sparkles" size={22} />, make: () => ({ type: "prompt", attrs: { tool: null, output: "" }, content: [{ type: "text", text: "Write the prompt here." }] }) },
  { id: "columns", label: "Two columns", glyph: <b className="text-[1.1rem] leading-none">▯▯</b>, make: () => ({ type: "columns", content: [{ type: "column", content: [p("Left column.")] }, { type: "column", content: [p("Right column.")] }] }) },
  { id: "space", label: "Space", glyph: <b className="text-[1.2rem] leading-none">↕</b>, make: () => ({ type: "spacer", attrs: { h: 40 } }) },
  { id: "sticker", label: "Sticker", glyph: <Icon name="star" size={22} /> },
];

function Seg<T extends string | number>({ value, options, onChange, label }: { value: T | undefined; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap overflow-hidden rounded-[10px] border border-indigo/15">
      {options.map((o) => (
        <button key={String(o.v)} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)} className={`min-h-9 px-3 text-sm font-semibold ${value === o.v ? "bg-lilac" : "bg-white hover:bg-offwhite"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const H = ({ children }: { children: ReactNode }) => <p className="mb-1.5 mt-4 text-sm font-bold first:mt-0">{children}</p>;

export function ArrangeView({ value, onChange, onWrite }: { value: Doc; onChange: (d: Doc) => void; onWrite: () => void }) {
  const { lib } = useStickerLib();
  const { call, send } = useAdminApi();
  const [doc, setDoc] = useState<Doc>(value);
  const [live, setLive] = useState<Doc | null>(null);
  const [mode, setMode] = useState<Mode>("desktop");
  const [sel, setSel] = useState<number | null>(null);
  const [flag, setFlag] = useState<number[]>([]);
  const [ghost, setGhost] = useState<Ghost>(null);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [readyOpen, setReadyOpen] = useState(false);
  const [own, setOwn] = useState<{ id: string; name: string; pattern: OwnPattern }[] | null>(null);
  const [pic, setPic] = useState<number | null>(null);
  const [stk, setStk] = useState<number | null>(null);
  const [k, setK] = useState(1);
  const [innerH, setInnerH] = useState(600);
  const past = useRef<Doc[]>([]);
  const future = useRef<Doc[]>([]);
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const phoneDrag = useRef<number | null>(null);
  const shown = live ?? doc;
  // The drag reads these at the end (state updaters must not commit).
  const liveRef = useRef<Doc | null>(null);
  const ghostRef = useRef<Ghost>(null);
  const putLive = (d: Doc | null) => {
    liveRef.current = d;
    setLive(d);
  };
  const putGhost = (g: Ghost) => {
    ghostRef.current = g;
    setGhost(g);
  };

  const commit = useCallback(
    (next: Doc) => {
      past.current = [...past.current.slice(-99), doc];
      future.current = [];
      setDoc(next);
      liveRef.current = null;
      setLive(null);
      onChange(next);
    },
    [doc, onChange],
  );
  /** Any change makes the text an arranged one (Simple read stays as before until then). */
  const change = useCallback((next: Doc) => commit(metaOf(next) ? next : arranged(next, { name: "own" })), [commit]);
  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(doc);
    setDoc(prev);
    onChange(prev);
  }, [doc, onChange]);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(doc);
    setDoc(next);
    onChange(next);
  }, [doc, onChange]);

  // Fit the 1160px page into the space there is.
  useLayoutEffect(() => {
    const o = outer.current;
    if (!o) return;
    const ro = new ResizeObserver(() => setK(Math.min(1, (o.clientWidth - 48) / (GRID + PAD * 2))));
    ro.observe(o);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setInnerH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  const ctx = useMemo(() => docCtx("editor", lib?.map ?? {}, "", true), [lib]);
  const placed = useMemo(() => placeAll(shown), [shown]);
  const checks = useMemo(() => readingCheck(doc), [doc]);
  const bad = checks.filter((c) => !c.ok);
  const fixable = bad.filter((c) => c.fix);
  const n = sel !== null ? doc.content[sel] : null;
  const L = n ? layOf(n) : null;
  const setSelLay = (patch: Partial<Lay>) => sel !== null && change({ ...doc, content: doc.content.map((x, i) => (i === sel ? setLay(x, patch) : x)) });
  const stickerName = (id: string) => lib?.map[id]?.name;

  // ── Geometry (page px, before scaling) ──
  const gridBox = () => {
    const r = wrap.current!.getBoundingClientRect();
    return { left: r.left, top: r.top, scale: r.width / (mode === "desktop" ? GRID : r.width) };
  };
  const colAt = (pageX: number) => Math.max(1, Math.min(12, Math.round(pageX / (COL + GAP)) + 1));
  const blockRects = () => {
    const g = gridBox();
    return Array.from(wrap.current!.querySelectorAll<HTMLElement>("[data-i]")).map((el) => {
      const r = el.getBoundingClientRect();
      return { i: Number(el.dataset.i), top: (r.top - g.top) / g.scale, bottom: (r.bottom - g.top) / g.scale, left: (r.left - g.left) / g.scale, right: (r.right - g.left) / g.scale };
    });
  };
  /** Where a block dropped at (x, y) goes: position in desktop order, and its columns. */
  const target = (x: number, y: number, s: number, skip: number | null) => {
    const rects = blockRects().filter((r) => r.i !== skip);
    const order = deskOrder(doc).filter((i) => i !== skip);
    const c = Math.max(1, Math.min(13 - s, colAt(x)));
    let at = order.length;
    let lineY = rects.length ? Math.max(...rects.map((r) => r.bottom)) + 8 : 0;
    for (const r of [...rects].sort((a, b) => order.indexOf(a.i) - order.indexOf(b.i))) {
      const idx = order.indexOf(r.i);
      if (y < r.top) {
        at = idx;
        lineY = r.top - 6;
        break;
      }
      if (y > r.bottom) continue;
      const rl = layOf(doc.content[r.i]);
      const rc = colsOf(rl);
      if ((rl.w === "own" || rl.w === "half") && c >= rc.c + rc.s) {
        // Beside it, in the same row.
        at = idx + 1;
        lineY = r.top;
        continue;
      }
      if (y < (r.top + r.bottom) / 2) {
        at = idx;
        lineY = r.top - 6;
        break;
      }
      at = idx + 1;
      lineY = r.bottom + 6;
    }
    const left = (c - 1) * (COL + GAP);
    const right = left + s * COL + (s - 1) * GAP;
    const lines = rects.flatMap((r) => [r.left, r.right]).filter((v) => Math.abs(v - left) < 2 || Math.abs(v - right) < 2);
    return { at, c, lineY, left, width: right - left, lines: [...new Set(lines.map(Math.round))] };
  };

  // ── Dragging blocks on the page ──
  function onDown(e: React.PointerEvent, i: number, kind: Drag["kind"]) {
    if (e.button !== 0) return;
    e.stopPropagation();
    setSel(i);
    setFlag([]);
    const l = layOf(doc.content[i]);
    if (l.lk || mode === "phone") return;
    const g = gridBox();
    const el = (e.currentTarget as HTMLElement).closest("[data-i]") as HTMLElement;
    const r = el.getBoundingClientRect();
    drag.current = { i, kind, lastX: e.clientX, x0: e.clientX, y0: e.clientY, grabX: (e.clientX - r.left) / g.scale, start: doc, moved: false, free: false };
    window.addEventListener("pointermove", stableMove);
    window.addEventListener("pointerup", stableUp, { once: true });
  }
  function onMove(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    d.lastX = e.clientX;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 4) return;
    d.moved = true;
    const g = gridBox();
    const x = (e.clientX - g.left) / g.scale;
    const y = (e.clientY - g.top) / g.scale;
    const nd = d.start.content[d.i];
    if (d.kind === "move") {
      if (e.altKey && FREE.has(nd.type)) {
        // Anywhere: an offset from its place, desktop only.
        const l = layOf(nd);
        const dx = Math.round((e.clientX - d.x0) / g.scale + (l.x ?? 0));
        const dy = Math.round((e.clientY - d.y0) / g.scale + (l.y ?? 0));
        d.free = true;
        putGhost(null);
        putLive({ ...d.start, content: d.start.content.map((m, j) => (j === d.i ? setLay(m, { ...toOwn(m), x: dx, y: dy }) : m)) });
        setTip({ x, y: y - 30, text: `Anywhere: ${dx}px, ${dy}px` });
        return;
      }
      d.free = false;
      putLive(null);
      const { s } = colsOf(layOf(nd));
      const t = target(x - d.grabX + (COL + GAP) / 2, y, s, d.i);
      putGhost({ x: t.left, y: t.lineY, w: t.width, label: `Column ${t.c}, ${s} of 12`, lines: t.lines, at: t.at, c: t.c, s });
      return;
    }
    // Pulling a side changes the width.
    const own = toOwn(nd);
    let c = own.c!;
    let s = own.s!;
    if (d.kind === "r") s = Math.max(2, Math.min(13 - c, colAt(x) - c + 1));
    else {
      const end = c + s - 1;
      c = Math.max(1, Math.min(end - 1, colAt(x - COL / 2) + 0));
      s = end - c + 1;
    }
    const next = setLay(nd, { w: "own", c, s });
    putLive({ ...d.start, content: d.start.content.map((m, j) => (j === d.i ? next : m)) });
    const left = (c - 1) * (COL + GAP);
    const words = TEXTY.has(nd.type) || nd.type === "heading" ? `, ${charsPerLine(next)} characters a line` : "";
    setTip({ x: left + (s * COL + (s - 1) * GAP) / 2, y: y - 40, text: `${s} columns${words}` });
  }
  function onUp() {
    window.removeEventListener("pointermove", stableMove);
    const d = drag.current;
    drag.current = null;
    setTip(null);
    const live = liveRef.current;
    const g = ghostRef.current;
    putLive(null);
    putGhost(null);
    if (!d || !d.moved) return;
    if (d.kind !== "move" || d.free) {
      if (live) change(live);
      return;
    }
    if (!g) return;
    const scale = gridBox().scale;
    const cols = colsOf(layOf(d.start.content[d.i]));
    let next = d.start;
    // Moved sideways: a preset width becomes its own size at the new columns.
    if (g.c !== cols.c && Math.abs(d.lastX - d.x0) / scale > (COL + GAP) / 2) next = { ...next, content: next.content.map((m, j) => (j === d.i ? setLay(m, { ...toOwn(m), c: g.c }) : m)) };
    next = moveDesk(next, d.i, g.at);
    change(next);
    setSel(metaOf(next)?.phone ? d.i : Math.min(g.at, next.content.length - 1));
  }
  const moveRef = useRef(onMove);
  const upRef = useRef(onUp);
  moveRef.current = onMove;
  upRef.current = onUp;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableMove = useCallback((e: PointerEvent) => moveRef.current(e), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableUp = useCallback(() => upRef.current(), []);
  useEffect(() => () => window.removeEventListener("pointermove", stableMove), [stableMove]);

  // ── Adding blocks ──
  const insertAt = useCallback(
    (nodeIn: DocNode, deskPos: number) => {
      const order = deskOrder(doc);
      const before = deskPos > 0 ? order[deskPos - 1] : -1;
      const dom = before + 1;
      let next: Doc = { ...doc, content: [...doc.content.slice(0, dom), nodeIn, ...doc.content.slice(dom)] };
      if (metaOf(next)?.phone) next = moveDesk(next, dom, deskPos);
      change(next);
      setSel(dom);
    },
    [doc, change],
  );
  const afterSel = () => (sel === null ? doc.content.length : deskRanks(doc)[sel] + 1);
  function add(id: string, at = afterSel()) {
    const item = PALETTE.find((x) => x.id === id);
    if (!item) return;
    if (id === "picture") return setPic(at);
    if (id === "sticker") return setStk(at);
    if (item.make) insertAt(item.make(), at);
  }
  function onDragOverPage(e: React.DragEvent) {
    if (!e.dataTransfer.types.includes("text/x-mb-block") || mode === "phone") return;
    e.preventDefault();
    const g = gridBox();
    const t = target((e.clientX - g.left) / g.scale, (e.clientY - g.top) / g.scale, 7, null);
    putGhost({ x: 0, y: t.lineY, w: GRID, label: "Drop it here", lines: [], at: t.at, c: 1, s: 12 });
  }
  function onDropPage(e: React.DragEvent) {
    const id = e.dataTransfer.getData("text/x-mb-block");
    const at = ghostRef.current?.at;
    putGhost(null);
    if (id && at !== undefined) {
      e.preventDefault();
      add(id, at);
    }
  }

  // ── Keys ──
  function onKey(e: React.KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return e.shiftKey ? redo() : undo();
    }
    if (mod && e.key.toLowerCase() === "y") {
      e.preventDefault();
      return redo();
    }
    if (sel === null || !n || !L) return;
    if (e.key === "Escape") return setSel(null);
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return remove();
    }
    if (!e.key.startsWith("Arrow") || L.lk) return;
    e.preventDefault();
    const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    const dy = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (mode === "phone") {
      if (dy) {
        change(movePhone(doc, sel, sel + dy));
        setSel(Math.max(0, Math.min(doc.content.length - 1, sel + dy)));
      }
      return;
    }
    if (FREE.has(n.type)) return setSelLay({ ...toOwn(n), x: (L.x ?? 0) + dx * 8, y: (L.y ?? 0) + dy * 8 });
    if (dx) {
      const o = toOwn(n);
      return setSelLay({ ...o, c: Math.max(1, Math.min(13 - o.s!, o.c! + dx)) });
    }
    const r = deskRanks(doc)[sel];
    const next = moveDesk(doc, sel, r + dy);
    change(next);
    if (!metaOf(next)?.phone) setSel(Math.max(0, Math.min(doc.content.length - 1, sel + dy)));
  }
  function remove() {
    if (sel === null) return;
    change({ ...doc, content: doc.content.length > 1 ? doc.content.filter((_, i) => i !== sel) : [{ type: "paragraph" }] });
    setSel(null);
  }
  const layer = (d: number) => setSelLay({ z: Math.max(-3, Math.min(5, (L?.z ?? 0) + d)) || undefined });

  // ── Own layouts ──
  const loadOwn = useCallback(async () => {
    try {
      const d = await call<{ layouts: { id: string; name: string; pattern: OwnPattern }[] }>("/api/admin/layouts");
      setOwn(d.layouts);
    } catch (e) {
      fail(e);
    }
  }, [call]);
  useEffect(() => {
    if (readyOpen && !own) void loadOwn();
  }, [readyOpen, own, loadOwn]);
  async function saveOwn() {
    const name = window.prompt("Name for this layout", "My layout");
    if (!name?.trim()) return;
    try {
      await send("/api/admin/layouts", "POST", { action: "save", name: name.trim(), pattern: patternOf(doc) });
      toast("Saved. It's under Your layouts.");
      void loadOwn();
    } catch (e) {
      fail(e);
    }
  }

  // ── Drawing ──
  const blocks = shown.content.map((m, i) => {
    const el = renderNode(m, i, ctx) ?? <div className="lay-empty" title="Empty line" />;
    const pl = placed[i];
    const l = layOf(m);
    const isSel = sel === i;
    return (
      <div
        key={i}
        data-i={i}
        className={`${pl.className} ${isSel ? "is-sel" : ""} ${flag.includes(i) ? "is-flag" : ""} ${l.lk ? "is-locked" : ""} ${drag.current?.i === i && ghost ? "is-drag" : ""}`}
        style={pl.style as CSSProperties}
        onPointerDown={(e) => onDown(e, i, "move")}
        onDoubleClick={onWrite}
      >
        {el}
        {isSel && mode === "desktop" && !l.lk ? (
          <>
            <span className="arr-h arr-h-l" onPointerDown={(e) => onDown(e, i, "l")} aria-hidden />
            <span className="arr-h arr-h-r" onPointerDown={(e) => onDown(e, i, "r")} aria-hidden />
          </>
        ) : null}
      </div>
    );
  });

  const overlay = (
    <>
      {ghost ? (
        <>
          <div className="pointer-events-none absolute left-[-48px] right-[-48px] border-t-2 border-dashed border-orange" style={{ top: ghost.y }} />
          <div className="pointer-events-none absolute h-3 rounded bg-blue/30" style={{ top: ghost.y - 6, left: ghost.x, width: ghost.w }} />
          <span className="pointer-events-none absolute -translate-y-full rounded-[8px] bg-blue px-3 py-1 text-[0.9rem] font-bold text-white" style={{ top: ghost.y - 10, left: ghost.x }}>
            {ghost.label}
          </span>
          {ghost.lines.map((x) => (
            <div key={x} className="pointer-events-none absolute bottom-[-48px] top-[-48px] border-l-2 border-dashed border-orange" style={{ left: x }} />
          ))}
        </>
      ) : null}
      {tip ? (
        <span className="pointer-events-none absolute z-50 -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-blue px-3 py-1 text-[0.9rem] font-bold text-white" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </span>
      ) : null}
    </>
  );

  const ranks = deskRanks(doc);
  const page =
    mode === "desktop" ? (
      <div style={{ width: (GRID + PAD * 2) * k, height: (innerH + 8) * k }} className="mx-auto">
        <div className="arr-ed origin-top-left" style={{ width: GRID + PAD * 2, transform: `scale(${k})` }}>
          <div ref={inner} className="rounded-[20px] bg-white shadow-sm" style={{ padding: PAD }}>
            <div className="arr-wrap relative" ref={wrap} onDragOver={onDragOverPage} onDragLeave={() => putGhost(null)} onDrop={onDropPage}>
              <div className="arr-guide" aria-hidden>
                {Array.from({ length: 12 }, (_, i) => (
                  <span key={i} />
                ))}
              </div>
              <div className="reading arr min-h-[300px]">{blocks}</div>
              {overlay}
            </div>
          </div>
        </div>
      </div>
    ) : (
      <div className="arr-ed arr-ed-phone mx-auto w-[410px] rounded-[44px] border-[10px] border-indigo bg-white px-5 py-8">
        <div className="arr-wrap relative" ref={wrap}>
          <div className="reading arr">{blocks}</div>
        </div>
      </div>
    );

  const swatch = (bg: Bg | undefined, label: string) => (
    <button
      key={bg ?? "none"}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={L?.bg === bg}
      onClick={() => setSelLay({ bg })}
      className={`h-9 w-9 rounded-full border-2 ${L?.bg === bg ? "border-blue ring-2 ring-blue/40" : "border-indigo/15"}`}
      style={{ background: bg ? BG[bg].hex : "linear-gradient(135deg,#fff 45%,#ff6a3d 47%,#ff6a3d 53%,#fff 55%)" }}
    />
  );

  const blockPanel = n && L && sel !== null && (
    <div>
      <div className="mb-3 flex items-start justify-between gap-2">
        <p className="text-[1.15rem] font-extrabold leading-tight">This {blockLabel(n, stickerName).split(":")[0].toLowerCase()}</p>
        <button type="button" className="adm-btn adm-btn-quiet !min-h-8 !px-2" onClick={() => setSel(null)} aria-label="Close">
          <Icon name="x" size={16} />
        </button>
      </div>
      {mode === "desktop" ? (
        <>
          <H>Width</H>
          <div className="grid grid-cols-2 gap-2">
            {WIDTHS.map((w) => (
              <button
                key={w.id}
                type="button"
                aria-pressed={L.w === w.id}
                className={`min-h-10 rounded-[10px] border text-sm font-semibold ${L.w === w.id ? "border-lilac bg-lilac" : "border-indigo/15 bg-white hover:bg-offwhite"}`}
                onClick={() => {
                  if (w.id === "half") return setSelLay({ w: "half", s: 6, c: colsOf(L).c > 4 ? 7 : 1 });
                  if (w.id === "own") return setSelLay(toOwn(n));
                  setSelLay({ w: w.id, c: undefined, s: undefined });
                }}
              >
                {w.label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-sm font-bold">
              Columns
              <select className="adm-field !min-h-10" value={colsOf(L).s} onChange={(e) => setSelLay({ ...toOwn(n), w: L.w === "half" ? "own" : "own", s: Number(e.target.value), c: Math.min(colsOf(L).c, 13 - Number(e.target.value)) })}>
                {Array.from({ length: 11 }, (_, j) => j + 2).map((s) => (
                  <option key={s} value={s}>
                    {s} of 12
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold">
              Starts at
              <select className="adm-field !min-h-10" value={colsOf(L).c} onChange={(e) => setSelLay({ ...toOwn(n), c: Number(e.target.value) })}>
                {Array.from({ length: 13 - colsOf(L).s }, (_, j) => j + 1).map((c) => (
                  <option key={c} value={c}>
                    Column {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {TEXTY.has(n.type) || n.type === "heading" ? (
            <>
              <H>Text</H>
              <Seg label="Text position" value={L.al ?? "left"} options={[{ v: "left", label: "Left" }, { v: "center", label: "Centre" }, { v: "right", label: "Right" }]} onChange={(al) => setSelLay({ al: al === "left" ? undefined : al })} />
              <H>Text size</H>
              <Seg label="Text size" value={L.ts ?? "n"} options={[{ v: "s", label: "Small" }, { v: "n", label: "Normal" }, { v: "l", label: "Large" }]} onChange={(ts) => setSelLay({ ts: ts === "n" ? undefined : (ts as "s" | "l") })} />
            </>
          ) : null}
          {n.type !== "sticker" ? (
            <>
              <H>Background</H>
              <div className="flex flex-wrap gap-2">
                {swatch(undefined, "None")}
                {(Object.keys(BG) as Bg[]).map((b) => swatch(b, BG[b].label))}
              </div>
            </>
          ) : (
            <>
              <H>Size on a computer: {Number(n.attrs?.w ?? 220)}px</H>
              <input type="range" className="w-full" min={80} max={280} value={Number(n.attrs?.w ?? 220)} onChange={(e) => change({ ...doc, content: doc.content.map((x, i) => (i === sel ? { ...x, attrs: { ...x.attrs, w: Number(e.target.value) } } : x)) })} />
            </>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            {(["sa", "sb"] as const).map((key) => (
              <label key={key} className="grid gap-1 text-sm font-bold">
                {key === "sa" ? "Space above" : "Space below"}
                <span className="flex items-center gap-1">
                  <input type="number" min={0} max={240} step={4} className="adm-field !min-h-10 w-full" placeholder="Usual" value={L[key] ?? ""} onChange={(e) => setSelLay({ [key]: e.target.value === "" ? undefined : Math.max(0, Math.min(240, Number(e.target.value))) })} />
                  px
                </span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="adm-btn adm-btn-quiet !min-h-10" onClick={() => layer(1)}>
              Forward
            </button>
            <button type="button" className="adm-btn adm-btn-quiet !min-h-10" onClick={() => layer(-1)}>
              Back
            </button>
            <button type="button" className="adm-btn adm-btn-quiet !min-h-10" aria-pressed={Boolean(L.lk)} onClick={() => setSelLay({ lk: L.lk ? undefined : true })}>
              <Icon name="lock" size={15} /> {L.lk ? "Unlock" : "Lock"}
            </button>
          </div>
          {FREE.has(n.type) && (L.x || L.y) ? (
            <p className="mt-3 text-sm">
              Placed {L.x ?? 0}px across, {L.y ?? 0}px down.{" "}
              <button type="button" className="font-bold underline" onClick={() => setSelLay({ x: undefined, y: undefined })}>
                Back on the columns
              </button>
            </p>
          ) : null}
          <p className="mt-4 text-sm text-indigo/70">Snaps to the columns. {FREE.has(n.type) ? "Hold Alt to place it anywhere. Arrow keys move it 8px." : "Arrow keys: left and right move a column, up and down change the order."}</p>
        </>
      ) : (
        <>
          <H>On phones</H>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={Boolean(L.ph)} onChange={(e) => setSelLay({ ph: e.target.checked || undefined })} /> Hide on phones
          </label>
          <H>Width on phones</H>
          <Seg label="Width on phones" value={L.pw ?? 100} options={[{ v: 100, label: "Full" }, { v: 75, label: "¾" }, { v: 50, label: "Half" }]} onChange={(pw) => setSelLay({ pw: pw === 100 ? undefined : (pw as 50 | 75) })} />
          {n.type === "sticker" ? (
            <>
              <H>Sticker size on phones: {Number(n.attrs?.mw ?? 150)}px</H>
              <input type="range" className="w-full" min={60} max={280} value={Number(n.attrs?.mw ?? 150)} onChange={(e) => change({ ...doc, content: doc.content.map((x, i) => (i === sel ? { ...x, attrs: { ...x.attrs, mw: Number(e.target.value) } } : x)) })} />
            </>
          ) : null}
          <p className="mt-3 text-sm text-indigo/70">Desktop does not change.</p>
        </>
      )}
      <div className="mt-5 flex flex-wrap gap-2 border-t border-indigo/10 pt-4">
        <button type="button" className="adm-btn adm-btn-quiet !min-h-10" onClick={onWrite}>
          <Icon name="pencil" size={15} /> Edit the words
        </button>
        <button type="button" className="adm-btn adm-btn-quiet !min-h-10" onClick={remove}>
          Remove
        </button>
      </div>
    </div>
  );

  const phonePanel = (
    <div>
      <p className="text-[1.15rem] font-extrabold">Order on phones</p>
      <p className="mt-1 text-sm">Everything stacks in one column. Drag to change the order. Desktop stays as it is.</p>
      <ol className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-2">
        {doc.content.map((m, i) => {
          const l = layOf(m);
          const moved = metaOf(doc)?.phone ? (ranks[i] > i ? "Moved up" : ranks[i] < i ? "Moved down" : "") : "";
          return (
            <li
              key={i}
              draggable
              onDragStart={() => (phoneDrag.current = i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                const from = phoneDrag.current;
                phoneDrag.current = null;
                if (from === null || from === i) return;
                change(movePhone(doc, from, i));
                setSel(i);
              }}
              className={`flex min-h-11 cursor-grab items-center gap-2 rounded-[12px] border bg-white px-3 text-sm ${sel === i ? "border-blue ring-1 ring-blue" : "border-indigo/15"} ${l.ph ? "opacity-55" : ""}`}
              onClick={() => setSel(i)}
            >
              <span aria-hidden className="text-indigo/50">⋮⋮</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{blockLabel(m, stickerName)}</span>
              <span className="shrink-0 text-xs">{l.ph ? "Hidden" : m.type === "sticker" ? `${Number(m.attrs?.mw ?? 150)} px` : moved}</span>
              <span className="flex shrink-0">
                <button type="button" className="px-1" aria-label="Up" disabled={i === 0} onClick={(e) => (e.stopPropagation(), change(movePhone(doc, i, i - 1)), setSel(i - 1))}>
                  ↑
                </button>
                <button type="button" className="px-1" aria-label="Down" disabled={i === doc.content.length - 1} onClick={(e) => (e.stopPropagation(), change(movePhone(doc, i, i + 1)), setSel(i + 1))}>
                  ↓
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      <button type="button" className="adm-btn adm-btn-quiet mt-4 w-full" disabled={!metaOf(doc)?.phone} onClick={() => change(samePhoneOrder(doc))}>
        Same order as desktop
      </button>
    </div>
  );

  const checkPanel = (
    <div>
      <p className="text-[1.15rem] font-extrabold">Reading check</p>
      <p className="mt-1 text-sm">{bad.length ? `${bad.length} ${bad.length === 1 ? "thing" : "things"} could read better. You can still publish.` : "Everything reads well."}</p>
      <ul className="mt-3 divide-y divide-indigo/10 border-t border-indigo/10">
        {[...bad, ...checks.filter((c) => c.ok)].map((c) => (
          <li key={c.id} className="flex items-start gap-3 py-3">
            <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${c.ok ? "bg-mint" : "bg-yellow"} text-sm font-extrabold`}>{c.ok ? <Icon name="check" size={15} /> : "!"}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold leading-snug">{c.title}</span>
              {c.detail ? <span className="block text-sm">{c.detail}</span> : null}
            </span>
            {!c.ok ? (
              c.fix ? (
                <button type="button" className="adm-btn adm-btn-quiet !min-h-9 shrink-0" onClick={() => (change(c.fix!(doc)), setFlag([]))}>
                  Fix
                </button>
              ) : c.at.length ? (
                <button
                  type="button"
                  className="adm-btn adm-btn-quiet !min-h-9 shrink-0"
                  onClick={() => {
                    setFlag(c.at);
                    wrap.current?.querySelector(`[data-i="${c.at[0]}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                >
                  Show
                </button>
              ) : null
            ) : null}
          </li>
        ))}
      </ul>
      {fixable.length ? (
        <button type="button" className="adm-btn mt-3 w-full" onClick={() => change(fixAll(doc))}>
          Fix all {fixable.length}
        </button>
      ) : null}
      <p className="mt-3 text-xs text-indigo/65">Fix changes the layout only. It never changes your words.</p>
    </div>
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col" onKeyDown={onKey}>
      <div className="flex flex-wrap items-center gap-2 border-b border-indigo/12 bg-white px-3 py-2">
        <Seg label="View" value={mode} options={[{ v: "desktop", label: "Desktop" }, { v: "phone", label: "Phone" }]} onChange={(m) => (setMode(m), putGhost(null))} />
        <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => (setSel(null), setMode("desktop"))}>
          Reading check{bad.length ? ` (${bad.length})` : ""}
        </button>
        <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => (change(tidy(doc)), toast("Tidied. Undo puts it back."))}>
          Tidy up
        </button>
        <button type="button" className="adm-btn adm-btn-quiet !min-h-9" disabled={!past.current.length} onClick={undo}>
          Undo
        </button>
        <button type="button" className="adm-btn adm-btn-quiet !min-h-9" disabled={!future.current.length} onClick={redo}>
          Redo
        </button>
        <span className="ml-auto text-sm text-indigo/65">{metaOf(doc) ? `Layout: ${READY.find((r) => r.id === metaOf(doc)?.name)?.name ?? "your own"}` : "Simple read"}</span>
      </div>
      <div className="flex min-h-0 flex-1">
        <aside aria-label="Drag one in" className="w-[220px] shrink-0 overflow-y-auto border-r border-indigo/12 bg-white p-4">
          <p className="mb-3 text-[1.05rem] font-extrabold">Drag one in</p>
          <div className="grid grid-cols-2 gap-2">
            {PALETTE.map((b) => (
              <button
                key={b.id}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/x-mb-block", b.id);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => add(b.id)}
                className="grid min-h-[76px] place-items-center gap-1 rounded-[14px] bg-offwhite p-2 text-center text-[0.8rem] font-semibold hover:bg-lilac/60"
                title={`${b.label}: drag onto the page, or click to add after the chosen block`}
              >
                {b.glyph}
                {b.label}
              </button>
            ))}
          </div>
          <button type="button" className="adm-btn adm-btn-quiet mt-4 w-full" onClick={() => setReadyOpen(true)}>
            Ready layouts
          </button>
        </aside>
        <div
          ref={outer}
          className="min-w-0 flex-1 overflow-auto p-6 outline-none"
          tabIndex={0}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSel(null);
          }}
        >
          {page}
        </div>
        <aside aria-label="Settings" className="w-[320px] shrink-0 overflow-y-auto border-l border-indigo/12 bg-white p-5">
          {sel !== null && n ? blockPanel : null}
          {mode === "phone" ? <div className={sel !== null ? "mt-6 border-t border-indigo/10 pt-5" : ""}>{phonePanel}</div> : sel === null ? checkPanel : null}
        </aside>
      </div>

      {readyOpen ? (
        <div className="fixed inset-0 z-[90] overflow-y-auto bg-offwhite p-6 sm:p-10" role="dialog" aria-modal="true" aria-label="Ready layouts">
          <div className="mx-auto max-w-[1200px]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-[2.4rem] font-extrabold leading-tight">Ready layouts</h2>
                <p className="mt-1">Pick one, then move anything. Your text stays when you switch.</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="adm-btn adm-btn-quiet" onClick={saveOwn}>
                  Save my own layout
                </button>
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setReadyOpen(false)}>
                  Close
                </button>
              </div>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {READY.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`rounded-[20px] border bg-white p-4 text-left hover:border-blue ${metaOf(doc)?.name === r.id || (!metaOf(doc) && r.id === "simple") ? "border-blue ring-2 ring-blue/30" : "border-indigo/12"}`}
                  onClick={() => {
                    commit(r.apply(doc));
                    setSel(null);
                    setReadyOpen(false);
                    toast(`${r.name} on. Undo puts it back.`);
                  }}
                >
                  <Mini id={r.id} />
                  <span className="mt-3 block font-extrabold">{r.name}</span>
                  <span className="block text-sm">{r.hint}</span>
                </button>
              ))}
            </div>
            <h3 className="mt-10 text-[1.3rem] font-extrabold">Your layouts</h3>
            {own === null ? (
              <p className="mt-2 text-sm">Loading…</p>
            ) : own.length ? (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {own.map((o) => (
                  <li key={o.id} className="flex items-center gap-2 rounded-[14px] border border-indigo/12 bg-white p-3">
                    <span className="min-w-0 flex-1 truncate font-bold">{o.name}</span>
                    <button
                      type="button"
                      className="adm-btn !min-h-9"
                      onClick={() => {
                        commit(applyPattern(doc, o.pattern, "own"));
                        setReadyOpen(false);
                        toast(`${o.name} on. Undo puts it back.`);
                      }}
                    >
                      Use
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-quiet !min-h-9"
                      onClick={async () => {
                        if (!window.confirm(`Delete the layout "${o.name}"? Pages that used it keep their look.`)) return;
                        try {
                          await send("/api/admin/layouts", "POST", { action: "delete", id: o.id });
                          setOwn(own.filter((x) => x.id !== o.id));
                        } catch (e) {
                          fail(e);
                        }
                      }}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm">None yet. Arrange a page, then click &quot;Save my own layout&quot;.</p>
            )}
          </div>
        </div>
      ) : null}

      <PictureDialog
        open={pic !== null}
        slot="inline"
        onClose={() => setPic(null)}
        onSave={(r) => {
          const at = pic ?? doc.content.length;
          setPic(null);
          insertAt({ type: "image", attrs: { src: r.src, alt: r.alt, w: r.w ?? null, h: r.h ?? null, caption: r.caption ?? null, size: "full" } }, at);
        }}
      />
      <StickerPicker
        open={stk !== null}
        onClose={() => setStk(null)}
        onPick={(s) => {
          const at = stk ?? doc.content.length;
          setStk(null);
          insertAt({ type: "sticker", attrs: { sticker: s.id, ...STICKER_DEFAULTS, lay: { w: "own", c: 10, s: 3 } } }, at);
        }}
      />
    </div>
  );
}

/** Small drawings of the ready layouts. */
function Mini({ id }: { id: string }) {
  const bar = (w: string, cls = "bg-indigo/25") => <span className={`block h-1.5 rounded ${cls}`} style={{ width: w }} />;
  const lines = (n: number) => (
    <span className="grid gap-1.5">
      {Array.from({ length: n }, (_, i) => (
        <span key={i}>{bar(i === n - 1 ? "60%" : "100%")}</span>
      ))}
    </span>
  );
  const title = <span className="mx-auto block h-3 w-1/2 rounded bg-indigo" />;
  let body: ReactNode;
  switch (id) {
    case "teardown":
      body = (
        <span className="grid grid-cols-[1.4fr_1fr] gap-3">
          <span className="h-20 rounded bg-mint" />
          {lines(5)}
        </span>
      );
      break;
    case "steps":
      body = (
        <span className="grid gap-3 px-6">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex gap-2">
              <span className="h-3 w-3 shrink-0 rounded bg-blue" />
              {lines(2)}
            </span>
          ))}
        </span>
      );
      break;
    case "beforeafter":
      body = (
        <span className="grid gap-3">
          <span className="grid grid-cols-2 gap-2 px-4">
            <span className="h-14 rounded bg-white ring-1 ring-indigo/10" />
            <span className="h-14 rounded bg-lilac" />
          </span>
          <span className="px-6">{lines(3)}</span>
        </span>
      );
      break;
    case "bigstory":
      body = (
        <span className="grid gap-3">
          <span className="block h-12 rounded bg-blue p-3">
            <span className="block h-2 w-2/3 rounded bg-white" />
          </span>
          <span className="px-6">{lines(3)}</span>
          <span className="mx-3 block h-8 rounded bg-mint" />
        </span>
      );
      break;
    case "twocols":
      body = (
        <span className="grid gap-3">
          <span className="grid grid-cols-2 gap-3">
            {lines(5)}
            {lines(5)}
          </span>
          <span className="block h-8 rounded bg-yellow" />
        </span>
      );
      break;
    case "template":
      body = (
        <span className="grid grid-cols-[0.8fr_1fr] gap-3">
          <span className="h-24 rounded bg-white ring-1 ring-indigo/10" />
          <span className="grid content-start gap-2">
            <span className="block h-3 w-3/4 rounded bg-indigo" />
            {lines(3)}
            <span className="block h-4 w-1/3 rounded bg-yellow" />
          </span>
        </span>
      );
      break;
    case "blank":
      body = <span className="block h-24" />;
      break;
    default:
      body = (
        <span className="grid gap-3 px-6">
          {lines(4)}
          <span className="block h-6 rounded bg-yellow" />
          {lines(3)}
        </span>
      );
  }
  return (
    <span className="grid h-[150px] content-start gap-3 overflow-hidden rounded-[14px] bg-offwhite p-4">
      {id === "bigstory" || id === "blank" || id === "template" ? null : title}
      {body}
    </span>
  );
}
