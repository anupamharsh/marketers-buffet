"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { Pic } from "@/content/types";
import { SLOTS, slotSize, tooSmall, type SlotId } from "@/lib/pictures";
import { Icon } from "@/components/ui/Icon";
import { fail, useAdminApi } from "../kit";
import { cropToBlob, usePictureUpload, type MediaItem } from "./upload";

/*
 * Choosing a picture for a slot (round 2 "Pictures"):
 * 1. pick one from the library (searchable) or upload one (drag it in, or choose a file),
 * 2. crop it to the slot's shape on screen, and click the important spot,
 * 3. write the alt text (required) and see the card on desktop and phone, then save.
 * A crop is saved as a new picture in the library, so the original stays as it was.
 */

export type PicResult = Pic & { caption?: string; size?: "small" | "medium" | "full" };
type Source = { url: string; w: number; h: number; alt: string; id?: string; svg: boolean };
type Box = { x: number; y: number; w: number; h: number };

const fullCrop = (s: Source, ratio: number): Box => {
  const w = Math.min(s.w, s.h * ratio);
  const h = w / ratio;
  return { x: (s.w - w) / 2, y: (s.h - h) / 2, w, h };
};
const same = (a: Box, b: Box) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2 && Math.abs(a.w - b.w) < 2 && Math.abs(a.h - b.h) < 2;

/** A picture shown through a crop box at a given width (CSS only, nothing is cut yet). */
function Cropped({ src, source, box, width, ratio, focus, rounded = "rounded-[14px]" }: { src: string; source: Source; box: Box; width: number; ratio: number; focus?: { x: number; y: number }; rounded?: string }) {
  const height = width / ratio;
  // The box may not match the shape exactly (whole picture): cover the frame, keeping the spot in view.
  const scale = Math.max(width / box.w, height / box.h);
  const fx = focus ? focus.x / 100 : 0.5;
  const fy = focus ? focus.y / 100 : 0.5;
  const left = -(box.x * scale) - Math.max(0, box.w * scale - width) * fx;
  const top = -(box.y * scale) - Math.max(0, box.h * scale - height) * fy;
  return (
    <div className={`relative overflow-hidden bg-lilac ${rounded}`} style={{ width, height }}>
      <img src={src} alt="" draggable={false} className="absolute max-w-none select-none" style={{ width: source.w * scale, height: source.h * scale, left, top }} />
    </div>
  );
}

function CropBox({ source, ratio, box, onBox }: { source: Source; ratio: number; box: Box; onBox: (b: Box) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; box: Box } | null>(null);
  const maxW = 520;
  const maxH = 340;
  const scale = Math.min(maxW / source.w, maxH / source.h, 1.5);
  const biggest = fullCrop(source, ratio);
  const zoom = Math.round((biggest.w / box.w) * 100);
  const clamp = (b: Box): Box => ({ ...b, x: Math.max(0, Math.min(source.w - b.w, b.x)), y: Math.max(0, Math.min(source.h - b.h, b.y)) });
  const down = (e: RPointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, box };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    onBox(clamp({ ...d.box, x: d.box.x + (e.clientX - d.px) / scale, y: d.box.y + (e.clientY - d.py) / scale }));
  };
  const setZoom = (pct: number) => {
    const w = biggest.w / (pct / 100);
    const h = w / ratio;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    onBox(clamp({ x: cx - w / 2, y: cy - h / 2, w, h }));
  };
  return (
    <div className="grid gap-3">
      <div ref={frame} className="relative mx-auto touch-none select-none overflow-hidden rounded-[10px] bg-indigo/10" style={{ width: source.w * scale, height: source.h * scale }}>
        <img src={source.url} alt="" draggable={false} className="absolute inset-0 h-full w-full max-w-none opacity-40" />
        <div
          role="slider"
          tabIndex={0}
          aria-label="Crop area. Drag it, or use the arrow keys."
          aria-valuenow={zoom}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 40 : 10;
            const k = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
            if (!k) return;
            e.preventDefault();
            onBox(clamp({ ...box, x: box.x + k[0] / scale, y: box.y + k[1] / scale }));
          }}
          className="absolute cursor-move overflow-hidden outline outline-2 outline-white ring-2 ring-indigo focus-visible:ring-[#ff6a3d]"
          style={{ left: box.x * scale, top: box.y * scale, width: box.w * scale, height: box.h * scale }}
        >
          <img src={source.url} alt="" draggable={false} className="absolute max-w-none" style={{ width: source.w * scale, height: source.h * scale, left: -box.x * scale, top: -box.y * scale }} />
        </div>
      </div>
      <label className="flex items-center gap-3 text-sm font-semibold">
        Zoom
        <input type="range" min={100} max={400} value={Math.min(400, zoom)} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[#1a0b4b]" />
      </label>
    </div>
  );
}

export function PictureDialog({
  open,
  slot: slotId,
  value,
  onClose,
  onSave,
  title = "Title of the page",
}: {
  open: boolean;
  slot: SlotId;
  value?: PicResult | null;
  onClose: () => void;
  onSave: (p: PicResult) => void;
  /** Used in the card preview. */
  title?: string;
}) {
  const slot = SLOTS[slotId];
  const { call, send } = useAdminApi();
  const upload = usePictureUpload();
  const [step, setStep] = useState<"pick" | "edit">("pick");
  const [media, setMedia] = useState<MediaItem[] | null>(null);
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [whole, setWhole] = useState(false);
  const [focus, setFocus] = useState<{ x: number; y: number } | undefined>();
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [size, setSize] = useState<"small" | "medium" | "full">("full");
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(
    (q = "") => {
      call<{ media: MediaItem[] }>(`/api/admin/media${q ? `?q=${encodeURIComponent(q)}` : ""}`)
        .then((d) => setMedia(d.media))
        .catch((e) => {
          setMedia([]);
          fail(e);
        });
    },
    [call],
  );

  const begin = useCallback(
    (m: { url: string; w?: number | null; h?: number | null; alt?: string | null; id?: string }, keep?: PicResult | null) => {
      const svg = /\.svg($|\?)/i.test(m.url);
      const go = (w: number, h: number) => {
        const s: Source = { url: m.url, w, h, alt: m.alt || "", id: m.id, svg };
        setSource(s);
        setBox(slot.ratio ? fullCrop(s, slot.ratio) : { x: 0, y: 0, w, h });
        setWhole(Boolean(keep) || svg || !slot.ratio);
        setFocus(keep?.focus);
        setAlt(keep?.alt || m.alt || "");
        setCaption(keep?.caption || "");
        setSize(keep?.size || "full");
        setErr(null);
        setStep("edit");
      };
      if (m.w && m.h) return go(m.w, m.h);
      const img = new Image();
      img.onload = () => go(img.naturalWidth || 1200, img.naturalHeight || 900);
      img.onerror = () => go(1200, 900);
      img.src = m.url;
    },
    [slot.ratio],
  );

  useEffect(() => {
    if (!open) return;
    setTerm("");
    setErr(null);
    if (value?.src) begin({ url: value.src, w: value.w, h: value.h, alt: value.alt }, value);
    else {
      setStep("pick");
      setSource(null);
    }
    load();
  }, [open, value, begin, load]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => load(term.trim()), 250);
    return () => clearTimeout(t);
  }, [term, open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  async function files(list: FileList | File[] | null) {
    const f = list && Array.from(list)[0];
    if (!f) return;
    setBusy("Uploading…");
    try {
      const m = await upload(f, { name: f.name });
      begin({ url: m.url, w: m.width, h: m.height, alt: m.alt, id: m.id });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const ratio = slot.ratio ?? (source ? source.w / source.h : 4 / 3);
  const cropped = Boolean(slot.ratio && source && box && !whole && !same(box, { x: 0, y: 0, w: source.w, h: source.h }));
  const view: Box | null = source && box ? (whole || !slot.ratio ? { x: 0, y: 0, w: source.w, h: source.h } : box) : null;
  const outW = view ? Math.round(Math.min(view.w, slot.ratio ? Math.max(slot.w * 1.5, 1600) : 2400)) : 0;
  const outH = view ? Math.round(view.h * (outW / view.w)) : 0;
  const small = source && view ? tooSmall(slot, Math.round(view.w), Math.round(view.h)) : false;

  async function save() {
    if (!source || !view) return;
    if (!alt.trim()) {
      setErr("Write the alt text first: what the picture shows, for people who can't see it.");
      return;
    }
    setBusy("Saving…");
    try {
      let out: PicResult = { src: source.url, alt: alt.trim(), w: source.w, h: source.h };
      if (cropped && box) {
        const blob = await cropToBlob(source.url, box, outW);
        const base = (source.url.split("/").pop() || "picture").replace(/\.[^.]+$/, "").replace(/^[0-9a-f]{8}-/, "");
        const m = await upload(blob, { name: `${base}-${slot.shape.replace(/[^0-9]+/g, "x")}.webp`, alt: alt.trim(), parent: source.id });
        out = { src: m.url, alt: alt.trim(), w: m.width ?? outW, h: m.height ?? outH };
      } else if (source.id && !source.alt) {
        await send("/api/admin/media", "PATCH", { id: source.id, alt: alt.trim() }).catch(() => {});
      }
      if (focus) out.focus = focus;
      if (slotId === "inline") {
        out.caption = caption.trim() || undefined;
        out.size = size;
      }
      onSave(out);
      onClose();
    } catch (e) {
      setErr(e instanceof Error && /tainted|security/i.test(e.message) ? "This picture can't be cropped here. Tick 'Use the whole picture' or upload it again." : e instanceof Error ? e.message : "Couldn't save the picture.");
    } finally {
      setBusy(null);
    }
  }

  const shown = useMemo(() => media ?? [], [media]);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[190] flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="pic-title" className="w-full max-w-4xl rounded-[14px] border border-indigo/12 bg-offwhite p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pic-title" className="text-[1.125rem] font-extrabold">
              {slot.label}
            </h2>
            <p className="mt-1 text-sm text-indigo/65">
              <strong className="text-indigo">{slotSize(slot)}</strong> · {slot.used}
            </p>
          </div>
          <button type="button" className="adm-btn adm-btn-quiet !w-10 !p-0" onClick={onClose} disabled={Boolean(busy)} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>

        {step === "pick" ? (
          <div className="mt-5 grid gap-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                files(e.dataTransfer.files);
              }}
              className={`grid place-items-center gap-2 rounded-[14px] border-2 border-dashed p-6 text-center ${over ? "border-blue bg-blue/5" : "border-indigo/20 bg-white"}`}
            >
              <input ref={fileInput} id="pic-file" type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" className="sr-only" onChange={(e) => files(e.target.files)} />
              <label htmlFor="pic-file" className={`adm-btn cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
                {busy ?? "Upload a picture"}
              </label>
              <p className="text-sm text-indigo/65">or drag it here. JPG, PNG, WebP or SVG, up to 8 MB.</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold">Or pick from the library</h3>
              <input type="search" className="adm-field max-w-xs" placeholder="Search pictures" aria-label="Search pictures" value={term} onChange={(e) => setTerm(e.target.value)} />
            </div>
            {media === null ? (
              <p className="text-indigo/65">Loading…</p>
            ) : shown.length === 0 ? (
              <p className="rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">{term ? "No pictures match that." : "No pictures yet. Upload the first one above."}</p>
            ) : (
              <ul className="grid max-h-[46vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
                {shown.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => begin({ url: m.url, w: m.width, h: m.height, alt: m.alt, id: m.id })} className="block w-full overflow-hidden rounded-xl border border-indigo/12 bg-white text-left hover:border-indigo/40">
                      <img src={m.url} alt={m.alt || ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                      <span className="block truncate px-2 pt-1.5 text-xs font-semibold">{m.alt || m.name || "No alt text"}</span>
                      <span className="flex items-center gap-1.5 px-2 pb-1.5 text-[0.7rem] text-indigo/65">
                        {m.width && m.height ? `${m.width} × ${m.height}` : "Size unknown"}
                        {tooSmall(slot, m.width, m.height) ? <span className="rounded-full bg-[#ff6a3d]/15 px-1.5 font-bold text-[#b3320b]">small</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : source && box && view ? (
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="grid content-start gap-4">
              {slot.ratio && !source.svg ? (
                <>
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} className="h-4 w-4 accent-[#1a0b4b]" />
                    Use the whole picture (no crop; the important spot stays in view)
                  </label>
                  {!whole ? <CropBox source={source} ratio={slot.ratio} box={box} onBox={setBox} /> : null}
                </>
              ) : null}
              <div className="grid gap-2">
                <p className="text-sm font-extrabold">Important spot</p>
                <p className="text-sm text-indigo/65">Click the part that must stay in view, such as a face. Phones and small cards keep it in the picture.</p>
                <button
                  type="button"
                  className="relative w-fit cursor-crosshair"
                  aria-label="Set the important spot"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setFocus({ x: Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, y: Math.round(((e.clientY - r.top) / r.height) * 1000) / 10 });
                  }}
                >
                  <Cropped src={source.url} source={source} box={view} width={Math.min(360, (200 * view.w) / view.h)} ratio={view.w / view.h} />
                  {focus ? <span aria-hidden className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-[#ff6a3d] shadow" style={{ left: `${focus.x}%`, top: `${focus.y}%` }} /> : null}
                </button>
                {focus ? (
                  <button type="button" className="w-fit text-sm font-semibold underline" onClick={() => setFocus(undefined)}>
                    Clear the spot (use the middle)
                  </button>
                ) : null}
              </div>
              <label className="grid gap-1.5 text-sm font-semibold">
                Alt text (required)
                <input className="adm-field" value={alt} maxLength={200} onChange={(e) => setAlt(e.target.value)} placeholder="What the picture shows, in one sentence" />
                <span className="text-xs font-normal text-indigo/65">Read aloud to people who can't see it, and shown if it doesn't load.</span>
              </label>
              {slotId === "inline" ? (
                <>
                  <label className="grid gap-1.5 text-sm font-semibold">
                    Caption (optional)
                    <input className="adm-field" value={caption} maxLength={300} onChange={(e) => setCaption(e.target.value)} />
                  </label>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    Size
                    {(["small", "medium", "full"] as const).map((s) => (
                      <button key={s} type="button" className="adm-chip" aria-pressed={size === s} onClick={() => setSize(s)}>
                        {s === "full" ? "Full width" : s === "medium" ? "Medium" : "Small"}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
              {small ? (
                <p role="alert" className="rounded-[10px] bg-[#ff6a3d]/12 p-3 text-sm font-semibold text-[#b3320b]">
                  This picture is {Math.round(view.w)} × {Math.round(view.h)} px, smaller than {slotSize(slot)}. It may look blurry. A bigger one is better.
                </p>
              ) : null}
              {err ? (
                <p role="alert" className="rounded-[10px] border border-[#b3320b] p-3 text-sm font-semibold text-[#b3320b]">
                  {err}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="adm-btn" onClick={save} disabled={Boolean(busy)}>
                  {busy ?? "Use this picture"}
                </button>
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setStep("pick")} disabled={Boolean(busy)}>
                  Choose another
                </button>
              </div>
            </div>

            <aside className="grid content-start gap-4" aria-label="How it will look">
              <p className="text-sm font-extrabold">How it will look</p>
              {(
                [
                  ["On a computer", slotId === "share" ? 300 : slotId === "inline" ? 280 : 280],
                  ["On a phone", slotId === "share" ? 220 : 200],
                ] as const
              ).map(([label, w]) => (
                <div key={label} className="grid gap-1.5">
                  <span className="text-xs font-bold text-indigo/65">{label}</span>
                  <div className="w-fit overflow-hidden rounded-[16px] border border-indigo/12 bg-white">
                    <Cropped src={source.url} source={source} box={view} width={w} ratio={slotId === "inline" ? view.w / view.h : ratio} focus={focus} rounded="rounded-none" />
                    {slotId === "card" || slotId === "templateCover" ? (
                      <div className="p-3" style={{ width: w }}>
                        <p className="text-[0.7rem] font-extrabold text-indigo/65">{slotId === "card" ? "Blog" : "Template"}</p>
                        <p className="line-clamp-2 text-[0.9rem] font-extrabold leading-tight">{title}</p>
                      </div>
                    ) : slotId === "share" ? (
                      <div className="p-2.5 text-[0.75rem]" style={{ width: w }}>
                        <p className="font-bold">marketersbuffet.com</p>
                        <p className="line-clamp-1">{title}</p>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
              <p className="text-xs text-indigo/65">
                Saved at {outW} × {outH} px{cropped ? " (cropped copy; the original stays in the library)" : ""}. The site makes smaller copies for phones by itself.
              </p>
            </aside>
          </div>
        ) : (
          <p className="mt-5 text-indigo/65">Loading the picture…</p>
        )}
      </div>
    </div>
  );
}
