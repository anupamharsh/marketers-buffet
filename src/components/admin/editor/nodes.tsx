"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Extension, mergeAttributes, Node } from "@tiptap/core";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Table } from "@tiptap/extension-table";
import type { Block } from "@/content/types";
import { TOOLS } from "@/content/tools";
import { SLOTS } from "@/lib/pictures";
import { Icon } from "@/components/ui/Icon";
import { renderBlock } from "@/components/article/Blocks";
import { BlockFields } from "../BlockEditor";
import { fail, useAdminApi } from "../kit";
import { PictureDialog } from "../pictures/PictureDialog";
import { StickerPicker, useStickerLib } from "../stickers/lib";
import { STICKER_DEFAULTS, type StickerNodeAttrs } from "@/content/sticker-lib";

/*
 * The writing editor's own boxes (round 2 "Formatting", the "Special" column).
 * Each one matches a box on the site (src/components/article/Doc.tsx). Text boxes
 * (prompt, callout, key takeaways) hold normal text, so text already written can be
 * turned into one and back. The others are filled in with small forms.
 */

const TOOL_OPTIONS = Object.entries(TOOLS).map(([value, t]) => ({ value, label: t.label }));
const stop = { onKeyDown: (e: React.KeyboardEvent) => e.stopPropagation(), onPaste: (e: React.ClipboardEvent) => e.stopPropagation() };

function BoxHead({ label, children, onRemove }: { label: string; children?: React.ReactNode; onRemove?: () => void }) {
  return (
    <div contentEditable={false} className="ed-boxhead flex flex-wrap items-center gap-2 select-none">
      <span className="ed-label">{label}</span>
      {children}
      {onRemove ? (
        <button type="button" className="ed-mini ml-auto" onClick={onRemove} aria-label={`Remove this ${label.toLowerCase()}`}>
          <Icon name="x" size={14} />
        </button>
      ) : null}
    </div>
  );
}

// ── Prompt box ───────────────────────────────────────────────────────
function PromptView({ node, updateAttributes }: NodeViewProps) {
  const [showOut, setShowOut] = useState(Boolean(node.attrs.output));
  return (
    <NodeViewWrapper className="ed-prompt" data-type="prompt">
      <BoxHead label="Prompt">
        <select className="ed-select" value={node.attrs.tool ?? ""} onChange={(e) => updateAttributes({ tool: e.target.value || null })} aria-label="Tool" {...stop}>
          <option value="">No tool</option>
          {TOOL_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="ed-hint">Copy button on the site</span>
        <button type="button" className="ed-mini" onClick={() => setShowOut((v) => !v)}>
          {showOut ? "Hide what came out" : "+ What came out"}
        </button>
      </BoxHead>
      <NodeViewContent as={"pre" as "div"} className="ed-prompt-text" />
      {showOut ? (
        <div contentEditable={false} className="ed-prompt-out">
          <span className="ed-label">What came out</span>
          <textarea className="adm-field !min-h-20" value={node.attrs.output ?? ""} onChange={(e) => updateAttributes({ output: e.target.value })} {...stop} />
        </div>
      ) : null}
    </NodeViewWrapper>
  );
}

export const Prompt = Node.create({
  name: "prompt",
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,
  addAttributes: () => ({ tool: { default: null }, output: { default: "" } }),
  parseHTML: () => [{ tag: 'div[data-type="prompt"]', preserveWhitespace: "full", contentElement: "pre" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "prompt" }), ["pre", 0]],
  addNodeView: () => ReactNodeViewRenderer(PromptView),
  addKeyboardShortcuts() {
    return {
      // Shift+Enter or Enter on an empty last line leaves the box.
      "Mod-Enter": () => this.editor.commands.exitCode(),
    };
  },
});

// ── Callout: tip, warning, example ───────────────────────────────────
const CALLOUTS = [
  { value: "tip", label: "Tip" },
  { value: "warning", label: "Watch out" },
  { value: "example", label: "Example" },
];
function CalloutView({ node, updateAttributes }: NodeViewProps) {
  return (
    <NodeViewWrapper className={`ed-callout ed-callout-${node.attrs.variant}`} data-type="callout">
      <BoxHead label="Callout">
        <select className="ed-select" value={node.attrs.variant} onChange={(e) => updateAttributes({ variant: e.target.value })} aria-label="Kind of callout" {...stop}>
          {CALLOUTS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <input className="ed-input" value={node.attrs.title ?? ""} placeholder={`Title (shows "${CALLOUTS.find((c) => c.value === node.attrs.variant)?.label}")`} onChange={(e) => updateAttributes({ title: e.target.value })} aria-label="Callout title" {...stop} />
      </BoxHead>
      <NodeViewContent className="ed-boxbody" />
    </NodeViewWrapper>
  );
}
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes: () => ({ variant: { default: "tip" }, title: { default: "" } }),
  parseHTML: () => [{ tag: 'aside[data-type="callout"]' }],
  renderHTML: ({ HTMLAttributes }) => ["aside", mergeAttributes(HTMLAttributes, { "data-type": "callout" }), 0],
  addNodeView: () => ReactNodeViewRenderer(CalloutView),
});

// ── Key takeaways ────────────────────────────────────────────────────
function TakeawaysView() {
  return (
    <NodeViewWrapper className="ed-takeaways" data-type="takeaways">
      <BoxHead label="Key takeaways" />
      <NodeViewContent className="ed-boxbody" />
    </NodeViewWrapper>
  );
}
export const Takeaways = Node.create({
  name: "takeaways",
  group: "block",
  content: "block+",
  defining: true,
  parseHTML: () => [{ tag: 'aside[data-type="takeaways"]' }],
  renderHTML: ({ HTMLAttributes }) => ["aside", mergeAttributes(HTMLAttributes, { "data-type": "takeaways" }), 0],
  addNodeView: () => ReactNodeViewRenderer(TakeawaysView),
});

// ── Picture (inside the text) ────────────────────────────────────────
function ImageView({ node, updateAttributes, selected, deleteNode }: NodeViewProps) {
  const [open, setOpen] = useState(false);
  const a = node.attrs as { src: string | null; alt: string; caption: string | null; size: "small" | "medium" | "full"; w: number | null; h: number | null };
  const small = a.w !== null && a.w < SLOTS.inline.w * 0.95;
  return (
    <NodeViewWrapper className={`ed-figure ed-size-${a.size} ${selected ? "is-selected" : ""}`} data-drag-handle>
      {a.src ? (
        <img src={a.src} alt={a.alt} className="block h-auto w-full rounded-[14px]" draggable={false} />
      ) : (
        <div className="grid aspect-[16/10] place-items-center rounded-[14px] bg-lilac p-4 text-center text-sm font-bold">{a.alt || "Picture missing. Click Change to upload it."}</div>
      )}
      {a.caption ? <p className="mt-2 text-[0.9rem] font-semibold">{a.caption}</p> : null}
      <div contentEditable={false} className="ed-figbar">
        {(["small", "medium", "full"] as const).map((s) => (
          <button key={s} type="button" className="ed-mini" aria-pressed={a.size === s} onClick={() => updateAttributes({ size: s })}>
            {s === "full" ? "Full" : s === "medium" ? "Medium" : "Small"}
          </button>
        ))}
        <button type="button" className="ed-mini" onClick={() => setOpen(true)}>
          Change, alt text, caption
        </button>
        <button type="button" className="ed-mini" onClick={() => deleteNode()} aria-label="Remove picture">
          <Icon name="x" size={14} />
        </button>
        {!a.alt ? <span className="ed-warn">Alt text missing</span> : null}
        {small ? <span className="ed-warn">Under {SLOTS.inline.w} px wide</span> : null}
      </div>
      <PictureDialog
        open={open}
        slot="inline"
        value={a.src ? { src: a.src, alt: a.alt, w: a.w ?? undefined, h: a.h ?? undefined, caption: a.caption ?? undefined, size: a.size } : null}
        onClose={() => setOpen(false)}
        onSave={(p) => updateAttributes({ src: p.src, alt: p.alt, w: p.w ?? null, h: p.h ?? null, caption: p.caption ?? null, size: p.size ?? "full" })}
      />
    </NodeViewWrapper>
  );
}
export const Figure = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    src: { default: null },
    alt: { default: "" },
    caption: { default: null },
    size: { default: "full" },
    w: { default: null },
    h: { default: null },
  }),
  parseHTML: () => [
    {
      tag: "img[src]",
      getAttrs: (el) => {
        const img = el as HTMLImageElement;
        return { src: img.getAttribute("src"), alt: img.getAttribute("alt") || "" };
      },
    },
  ],
  renderHTML: ({ HTMLAttributes }) => ["figure", ["img", mergeAttributes({ src: HTMLAttributes.src, alt: HTMLAttributes.alt })]],
  addNodeView: () => ReactNodeViewRenderer(ImageView),
});

// ── Before and after ─────────────────────────────────────────────────
type Side = { src: string; alt: string; label: string };
function BeforeAfterView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const [open, setOpen] = useState<null | "before" | "after">(null);
  const side = (k: "before" | "after") => (node.attrs[k] ?? { src: "", alt: "", label: "" }) as Side;
  return (
    <NodeViewWrapper className="ed-box" data-type="beforeAfter">
      <BoxHead label="Before and after" onRemove={() => deleteNode()} />
      <div contentEditable={false} className="grid gap-3 sm:grid-cols-2">
        {(["before", "after"] as const).map((k) => {
          const s = side(k);
          return (
            <div key={k} className="grid gap-2">
              <button type="button" onClick={() => setOpen(k)} className="block aspect-[4/3] overflow-hidden rounded-[12px] border border-indigo/14 bg-white">
                {s.src ? <img src={s.src} alt={s.alt} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-sm font-semibold text-indigo/65">Add the {k} picture</span>}
              </button>
              <input className="ed-input" value={s.label} placeholder={k === "before" ? "Before" : "After"} onChange={(e) => updateAttributes({ [k]: { ...s, label: e.target.value } })} aria-label={`${k} label`} {...stop} />
              {s.src && !s.alt ? <span className="ed-warn">Alt text missing</span> : null}
            </div>
          );
        })}
      </div>
      <PictureDialog
        open={open !== null}
        slot="inline"
        value={open && side(open).src ? { src: side(open).src, alt: side(open).alt } : null}
        onClose={() => setOpen(null)}
        onSave={(p) => open && updateAttributes({ [open]: { ...side(open), src: p.src, alt: p.alt } })}
      />
    </NodeViewWrapper>
  );
}
export const BeforeAfterNode = Node.create({
  name: "beforeAfter",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ before: { default: { src: "", alt: "", label: "Before" } }, after: { default: { src: "", alt: "", label: "After" } } }),
  parseHTML: () => [{ tag: 'div[data-type="beforeAfter"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "beforeAfter" })],
  addNodeView: () => ReactNodeViewRenderer(BeforeAfterView),
});

// ── Button ───────────────────────────────────────────────────────────
function ButtonView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  return (
    <NodeViewWrapper className="ed-box" data-type="button">
      <BoxHead label="Button" onRemove={() => deleteNode()}>
        <select className="ed-select" value={node.attrs.variant} onChange={(e) => updateAttributes({ variant: e.target.value })} aria-label="Button style" {...stop}>
          <option value="main">Main style</option>
          <option value="second">Second style</option>
        </select>
      </BoxHead>
      <div contentEditable={false} className="grid gap-2 sm:grid-cols-2">
        <input className="ed-input" value={node.attrs.label} placeholder="Words on the button" onChange={(e) => updateAttributes({ label: e.target.value })} aria-label="Button words" {...stop} />
        <input className="ed-input" value={node.attrs.href} placeholder="Link: /templates or https://…" onChange={(e) => updateAttributes({ href: e.target.value.trim() })} aria-label="Button link" {...stop} />
      </div>
      {!node.attrs.href ? <span contentEditable={false} className="ed-warn">Add a link, or the button won&apos;t show.</span> : null}
    </NodeViewWrapper>
  );
}
export const ButtonNode = Node.create({
  name: "button",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ label: { default: "Read more" }, href: { default: "" }, variant: { default: "main" } }),
  parseHTML: () => [{ tag: 'div[data-type="button"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "button" })],
  addNodeView: () => ReactNodeViewRenderer(ButtonView),
});

// ── File download ────────────────────────────────────────────────────
function DownloadView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const { send } = useAdminApi();
  const [busy, setBusy] = useState(false);
  async function pick(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    try {
      const out = await send<{ uploadUrl: string; url: string }>("/api/admin/upload", "POST", { target: "download", name: f.name, type: f.type || "application/octet-stream", size: f.size });
      const put = await fetch(out.uploadUrl, { method: "PUT", headers: { "content-type": f.type || "application/octet-stream" }, body: f });
      if (!put.ok) throw new Error("The upload didn't finish. Try again.");
      updateAttributes({ href: out.url, label: node.attrs.label && node.attrs.label !== "Download" ? node.attrs.label : f.name.replace(/\.[^.]+$/, ""), note: `${f.name.split(".").pop()?.toUpperCase()}, ${Math.max(1, Math.round(f.size / 1024))} KB` });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <NodeViewWrapper className="ed-box" data-type="download">
      <BoxHead label="File download" onRemove={() => deleteNode()}>
        <label className={`ed-mini cursor-pointer ${busy ? "opacity-60" : ""}`}>
          {busy ? "Uploading…" : node.attrs.href ? "Replace file" : "Upload a file"}
          <input type="file" className="sr-only" accept=".pdf,.zip,.docx,.xlsx,.pptx,.csv" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <span className="ed-hint">Anyone can download it. Paid files go in Templates.</span>
      </BoxHead>
      <div contentEditable={false} className="grid gap-2 sm:grid-cols-2">
        <input className="ed-input" value={node.attrs.label} placeholder="Name people see" onChange={(e) => updateAttributes({ label: e.target.value })} aria-label="Download name" {...stop} />
        <input className="ed-input" value={node.attrs.note} placeholder="Small line, for example PDF, 2 pages" onChange={(e) => updateAttributes({ note: e.target.value })} aria-label="Download note" {...stop} />
        <input className="ed-input sm:col-span-2" value={node.attrs.href} placeholder="Or paste a link: https://…" onChange={(e) => updateAttributes({ href: e.target.value.trim() })} aria-label="Download link" {...stop} />
      </div>
    </NodeViewWrapper>
  );
}
export const DownloadNode = Node.create({
  name: "download",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ label: { default: "Download" }, href: { default: "" }, note: { default: "" } }),
  parseHTML: () => [{ tag: 'div[data-type="download"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "download" })],
  addNodeView: () => ReactNodeViewRenderer(DownloadView),
});

// ── Video ────────────────────────────────────────────────────────────
function VideoView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const yt = String(node.attrs.url || "").match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1];
  return (
    <NodeViewWrapper className="ed-box" data-type="video">
      <BoxHead label="Video" onRemove={() => deleteNode()} />
      <div contentEditable={false} className="grid gap-2">
        <input className="ed-input" value={node.attrs.url} placeholder="YouTube link, or a direct link to a video file (https://…)" onChange={(e) => updateAttributes({ url: e.target.value.trim() })} aria-label="Video link" {...stop} />
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="ed-input" value={node.attrs.title} placeholder="Title (read aloud by screen readers)" onChange={(e) => updateAttributes({ title: e.target.value })} aria-label="Video title" {...stop} />
          <input className="ed-input" value={node.attrs.caption} placeholder="Caption (optional)" onChange={(e) => updateAttributes({ caption: e.target.value })} aria-label="Video caption" {...stop} />
        </div>
        {yt ? <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="" className="aspect-video w-full max-w-[360px] rounded-[12px] object-cover" /> : null}
      </div>
    </NodeViewWrapper>
  );
}
export const VideoNode = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ url: { default: "" }, title: { default: "" }, caption: { default: "" } }),
  parseHTML: () => [
    { tag: 'div[data-type="video"]' },
    {
      tag: 'iframe[src*="youtube"]',
      getAttrs: (el) => ({ url: (el as HTMLIFrameElement).getAttribute("src") || "", title: (el as HTMLIFrameElement).getAttribute("title") || "Video" }),
    },
  ],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "video" })],
  addNodeView: () => ReactNodeViewRenderer(VideoView),
});

// ── Columns ──────────────────────────────────────────────────────────
export const Columns = Node.create({
  name: "columns",
  group: "block",
  content: "column{2,3}",
  defining: true,
  isolating: true,
  parseHTML: () => [{ tag: 'div[data-type="columns"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "columns", class: "ed-columns" }), 0],
});
export const Column = Node.create({
  name: "column",
  content: "block+",
  isolating: true,
  parseHTML: () => [{ tag: 'div[data-type="column"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "column", class: "ed-column" }), 0],
});

// ── Kept as is: flow charts, step cards and galleries from before the editor ──
function LegacyView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const [open, setOpen] = useState(false);
  const b = node.attrs.block as Block;
  const name = b?.type === "flow" ? "Flow diagram" : b?.type === "steps" ? "Numbered steps" : "Gallery";
  return (
    <NodeViewWrapper className="ed-box" data-type="legacy">
      <BoxHead label={name} onRemove={() => deleteNode()}>
        <button type="button" className="ed-mini" onClick={() => setOpen((v) => !v)}>
          {open ? "Done" : "Edit"}
        </button>
      </BoxHead>
      <div contentEditable={false}>
        {open ? (
          <div className="grid gap-3 rounded-[12px] bg-white p-3" {...stop}>
            <BlockFields b={b as never} set={(patch) => updateAttributes({ block: { ...b, ...patch } })} />
          </div>
        ) : (
          <div className="reading pointer-events-none !max-w-none">{renderBlock(b, 0, "editor")}</div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
export const Legacy = Node.create({
  name: "legacy",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ block: { default: null } }),
  parseHTML: () => [{ tag: 'div[data-type="legacy"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes({ "data-type": "legacy" }, { class: HTMLAttributes.class })],
  addNodeView: () => ReactNodeViewRenderer(LegacyView),
});

/** Tables keep a caption (shown under the table on the site). */
export const CaptionTable = Table.extend({
  addAttributes() {
    return { ...this.parent?.(), caption: { default: "" } };
  },
});

// ── Sticker (sticker handoff): points to the library; settings for this one place ──
function StickerView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const { lib } = useStickerLib();
  const [open, setOpen] = useState(false);
  const [change, setChange] = useState(false);
  const a = node.attrs as StickerNodeAttrs;
  const s = lib?.map[a.sticker];
  const set = (p: Partial<StickerNodeAttrs>) => updateAttributes(p);
  return (
    <NodeViewWrapper className={`ed-box ${selected ? "is-selected" : ""}`} data-type="sticker" data-drag-handle>
      <div contentEditable={false} className="flex items-start gap-3">
        <div className="w-[96px] shrink-0" style={{ transform: `rotate(${a.tilt}deg)` }}>
          {s ? <img src={s.src} alt="" className="w-full" draggable={false} /> : <div className="grid aspect-square place-items-center rounded-[8px] bg-lilac text-xs font-bold">{lib ? "Sticker deleted" : "…"}</div>}
        </div>
        <div className="grid min-w-0 flex-1 gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ed-label">Sticker{s ? `: ${s.name}` : ""}</span>
            <select className="ed-select" value={a.side} onChange={(e) => set({ side: e.target.value as StickerNodeAttrs["side"] })} aria-label="Where it sits" {...stop}>
              <option value="right">Beside the text, right</option>
              <option value="left">Beside the text, left</option>
              <option value="between">Between paragraphs</option>
              <option value="corner">Corner of the box above</option>
            </select>
            <button type="button" className="ed-mini" onClick={() => setOpen((v) => !v)}>
              {open ? "Done" : "Settings"}
            </button>
            <button type="button" className="ed-mini" onClick={() => setChange(true)}>
              Change sticker
            </button>
            <button type="button" className="ed-mini" onClick={() => deleteNode()} aria-label="Remove this sticker">
              <Icon name="x" size={14} />
            </button>
          </div>
          <p className="ed-hint">Attached to the block above it. {a.side === "between" ? "Sits on its own line." : "On phones it goes just after that block."}</p>
          {open ? (
            <div className="grid gap-2 sm:grid-cols-2" {...stop}>
              <label className="grid gap-1 text-xs font-bold">
                Width on a computer: {a.w}px
                <input type="range" min={80} max={280} value={a.w} onChange={(e) => set({ w: Number(e.target.value) })} />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                Width on a phone: {a.mw}px
                <input type="range" min={60} max={280} value={a.mw} onChange={(e) => set({ mw: Number(e.target.value) })} />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                Tilt: {a.tilt}°
                <input type="range" min={-10} max={10} value={a.tilt} onChange={(e) => set({ tilt: Number(e.target.value) })} />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                On phones
                <select className="ed-select" value={a.ms} onChange={(e) => set({ ms: e.target.value as StickerNodeAttrs["ms"] })}>
                  <option value="right">After the block, right</option>
                  <option value="left">After the block, left</option>
                  <option value="center">After the block, centred</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-bold">
                Show on
                <select className="ed-select" value={a.show} onChange={(e) => set({ show: e.target.value as StickerNodeAttrs["show"] })}>
                  <option value="both">Computer and phone</option>
                  <option value="desktop">Computer only</option>
                  <option value="phone">Phone only</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-bold">
                Movement
                <select className="ed-select" value={a.move} onChange={(e) => set({ move: e.target.value as StickerNodeAttrs["move"] })}>
                  <option value="pop">Pops in once when seen</option>
                  <option value="wobble">Wobbles on hover</option>
                  <option value="still">Still</option>
                </select>
              </label>
              <input className="ed-input sm:col-span-2" value={a.href} placeholder="Link (optional): /templates or https://…" onChange={(e) => set({ href: e.target.value.trim() })} aria-label="Link" />
              <label className="grid gap-1 text-xs font-bold">
                From (India time)
                <input type="date" className="ed-input" value={a.from} onChange={(e) => set({ from: e.target.value })} />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                Until
                <input type="date" className="ed-input" value={a.until} onChange={(e) => set({ until: e.target.value })} />
              </label>
            </div>
          ) : null}
        </div>
      </div>
      <StickerPicker open={change} onClose={() => setChange(false)} onPick={(p) => set({ sticker: p.id })} />
    </NodeViewWrapper>
  );
}
export const StickerNode = Node.create({
  name: "sticker",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => Object.fromEntries(Object.entries({ sticker: "", ...STICKER_DEFAULTS }).map(([k, v]) => [k, { default: v }])),
  parseHTML: () => [{ tag: 'div[data-type="sticker"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes({ "data-type": "sticker" }, { class: HTMLAttributes.class })],
  addNodeView: () => ReactNodeViewRenderer(StickerView),
});

// ── Free layout (Arrange view): kept on every block while writing ─────
const LAYOUT_TYPES = ["paragraph", "heading", "bulletList", "orderedList", "taskList", "blockquote", "codeBlock", "horizontalRule", "table", "image", "prompt", "callout", "takeaways", "beforeAfter", "button", "download", "video", "columns", "details", "legacy", "sticker", "textbox", "spacer"];
/** `lay` on blocks and `arr` on the page: set in the Arrange view, carried through Write untouched. */
export const LayoutAttrs = Extension.create({
  name: "layoutAttrs",
  addGlobalAttributes: () => [
    { types: LAYOUT_TYPES, attributes: { lay: { default: null, rendered: false, keepOnSplit: false, parseHTML: () => null } } },
    { types: ["doc"], attributes: { arr: { default: null, rendered: false, parseHTML: () => null } } },
  ],
});

function TextBoxView() {
  return (
    <NodeViewWrapper className="ed-takeaways" data-type="textbox">
      <BoxHead label="Text box" />
      <NodeViewContent className="ed-boxbody" />
    </NodeViewWrapper>
  );
}
/** Several paragraphs, headings or lists kept together, so they can sit beside a picture. */
export const TextBox = Node.create({
  name: "textbox",
  group: "block",
  content: "block+",
  defining: true,
  parseHTML: () => [{ tag: 'div[data-type="textbox"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "textbox" }), 0],
  addNodeView: () => ReactNodeViewRenderer(TextBoxView),
});

function SpacerView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  return (
    <NodeViewWrapper className={`ed-box ${selected ? "is-selected" : ""}`} data-type="spacer" data-drag-handle>
      <div contentEditable={false} className="flex items-center gap-3">
        <span className="ed-label">Empty space</span>
        <input type="range" min={8} max={400} step={8} value={node.attrs.h} onChange={(e) => updateAttributes({ h: Number(e.target.value) })} aria-label="Height" {...stop} />
        <span className="ed-hint">{node.attrs.h}px</span>
        <button type="button" className="ed-mini ml-auto" onClick={() => deleteNode()} aria-label="Remove this space">
          <Icon name="x" size={14} />
        </button>
      </div>
    </NodeViewWrapper>
  );
}
export const Spacer = Node.create({
  name: "spacer",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ h: { default: 40 } }),
  parseHTML: () => [{ tag: 'div[data-type="spacer"]' }],
  renderHTML: () => ["div", { "data-type": "spacer" }],
  addNodeView: () => ReactNodeViewRenderer(SpacerView),
});
