"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { STICKER_MAX, STICKER_MIN_W, STICKER_TYPES, type StickerMap, type StickerRec } from "@/content/sticker-lib";
import { toast } from "@/components/ui/Toaster";
import { fail, useAdminApi } from "../kit";
import { sizeOf } from "../pictures/upload";

/* The sticker library in the dashboard: one shared list, uploads with name and words. */

export type AdminSticker = StickerRec & {
  spots?: { page: string; pos: number; since: string; before: number | null; after: number | null; readersAfter: number }[];
  tags: string[];
  width: number | null;
  height: number | null;
  path: string | null;
  seed: boolean;
  versions: { src: string; at: string }[];
  deleted_at: string | null;
  created_at: string;
  created_by: string | null;
  used: { label: string; href: string }[];
  views: number;
  taps: number;
};

let cache: { list: AdminSticker[]; map: StickerMap; role: "admin" | "editor"; rules: Record<string, unknown>[] } | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function useStickerLib() {
  const { call } = useAdminApi();
  const state = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => cache,
    () => null,
  );
  const reload = useCallback(async () => {
    try {
      const d = await call<{ stickers: (AdminSticker & { src: string })[]; role: "admin" | "editor"; rules: Record<string, unknown>[] }>("/api/admin/stickers");
      const list = d.stickers.map((s) => ({ ...s, w: s.width ?? 600, h: s.height ?? 600 }));
      cache = { list, role: d.role, rules: d.rules, map: Object.fromEntries(list.map((s) => [s.id, { id: s.id, name: s.name, words: s.words, src: s.src, w: s.w, h: s.h }])) };
      emit();
    } catch (e) {
      fail(e);
    }
  }, [call]);
  useEffect(() => {
    if (!cache) void reload();
  }, [reload]);
  return { lib: state, reload };
}

/** Checks a file and reads its size and whether the background is see-through. */
async function inspect(f: File) {
  if (!STICKER_TYPES.includes(f.type)) return { error: "Use PNG, WebP, SVG or GIF." };
  if (f.size > STICKER_MAX) return { error: "Up to 2 MB." };
  const dims = await sizeOf(f);
  const warn: string[] = [];
  if (dims && dims.w < STICKER_MIN_W) warn.push(`${dims.w}px wide: 600px or more looks sharper.`);
  if (f.type !== "image/svg+xml") {
    try {
      const bmp = await createImageBitmap(f);
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      const corners = [
        [0, 0],
        [bmp.width - 1, 0],
        [0, bmp.height - 1],
        [bmp.width - 1, bmp.height - 1],
      ].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3]);
      if (corners.every((a) => a > 250)) warn.push("The background looks solid. Stickers look best with a clear background.");
    } catch {}
  }
  return { dims, warn };
}

/** Sends one file to storage (or the SVG text to the server), ready for create or replace. */
export function useStickerFile() {
  const { send } = useAdminApi();
  return useCallback(
    async (f: File) => {
      const dims = await sizeOf(f);
      if (f.type === "image/svg+xml") return { svg: await f.text(), w: dims?.w, h: dims?.h };
      const s = await send<{ key: string; uploadUrl: string }>("/api/admin/stickers", "POST", { action: "sign", name: f.name, type: f.type, size: f.size });
      const put = await fetch(s.uploadUrl, { method: "PUT", headers: { "content-type": f.type }, body: f });
      if (!put.ok) throw new Error("The upload didn't finish. Try again.");
      return { key: s.key, w: dims?.w, h: dims?.h };
    },
    [send],
  );
}

type Pending = { file: File; url: string; name: string; words: string; tags: string; warn: string[]; error?: string };

/** Drop several files, give each a name and its words, then upload them all. */
export function StickerUpload({ onDone }: { onDone?: (ids: string[]) => void }) {
  const { send } = useAdminApi();
  const { reload } = useStickerLib();
  const put = useStickerFile();
  const [list, setList] = useState<Pending[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | File[]) {
    const next: Pending[] = [];
    for (const f of Array.from(files).slice(0, 20)) {
      const r = await inspect(f);
      const name = f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
      next.push({ file: f, url: URL.createObjectURL(f), name, words: "", tags: "", warn: "warn" in r ? (r.warn ?? []) : [], error: "error" in r ? r.error : undefined });
    }
    setList((l) => [...l, ...next]);
  }
  const set = (i: number, p: Partial<Pending>) => setList((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const ready = list.length > 0 && list.every((x) => !x.error && x.name.trim() && x.words.trim());

  async function upload() {
    setBusy(true);
    const ids: string[] = [];
    try {
      for (const p of list) {
        const f = await put(p.file);
        const r = await send<{ id: string }>("/api/admin/stickers", "POST", { action: "create", ...f, name: p.name, words: p.words, tags: p.tags.split(",") });
        ids.push(r.id);
      }
      toast(ids.length === 1 ? "Sticker added." : `${ids.length} stickers added.`);
      list.forEach((p) => URL.revokeObjectURL(p.url));
      setList([]);
      await reload();
      onDone?.(ids);
    } catch (e) {
      fail(e);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add(e.dataTransfer.files);
        }}
        className={`grid place-items-center gap-2 rounded-[14px] border-2 border-dashed p-5 text-center ${over ? "border-blue bg-blue/5" : "border-indigo/20 bg-white"}`}
      >
        <label className="adm-btn cursor-pointer">
          Choose sticker files
          <input type="file" multiple accept="image/png,image/webp,image/gif,image/svg+xml" className="sr-only" onChange={(e) => (e.target.files && add(e.target.files), (e.target.value = ""))} />
        </label>
        <p className="text-sm text-indigo/65">or drop several here. PNG, WebP, SVG or GIF, clear background, 600px wide or more, up to 2 MB.</p>
      </div>
      {list.map((p, i) => (
        <div key={p.url} className="grid grid-cols-[72px_1fr_auto] items-start gap-3 rounded-[12px] border border-indigo/12 bg-white p-3">
          <img src={p.url} alt="" className="h-[72px] w-[72px] rounded-[8px] bg-[repeating-conic-gradient(#eee_0%_25%,#fff_0%_50%)] bg-[length:12px_12px] object-contain" />
          <div className="grid gap-2">
            {p.error ? <p className="text-sm font-bold text-[#b3320b]">{p.error}</p> : null}
            <input className="adm-field !min-h-9" value={p.name} maxLength={80} placeholder="Name" aria-label="Name" onChange={(e) => set(i, { name: e.target.value })} />
            <input className="adm-field !min-h-9" value={p.words} maxLength={300} placeholder="The words on the sticker (for screen readers)" aria-label="Words on the sticker" onChange={(e) => set(i, { words: e.target.value })} />
            <input className="adm-field !min-h-9" value={p.tags} maxLength={200} placeholder="Tags, comma between (optional)" aria-label="Tags" onChange={(e) => set(i, { tags: e.target.value })} />
            {p.warn.map((w) => (
              <p key={w} className="text-xs font-bold text-[#b3320b]">
                {w}
              </p>
            ))}
          </div>
          <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !px-2" aria-label="Remove" onClick={() => setList((l) => l.filter((_, k) => k !== i))}>
            ✕
          </button>
        </div>
      ))}
      {list.length ? (
        <button type="button" className="adm-btn justify-self-start" disabled={!ready || busy} onClick={upload}>
          {busy ? "Uploading…" : `Upload ${list.length === 1 ? "sticker" : `${list.length} stickers`}`}
        </button>
      ) : null}
      {list.length && !ready ? <p className="text-xs text-indigo/65">Each sticker needs a name and its words.</p> : null}
    </div>
  );
}

/** Pick a sticker from the library (search, tags), or upload a new one. */
export function StickerPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (s: StickerRec) => void }) {
  const { lib } = useStickerLib();
  const [q, setQ] = useState("");
  const [upload, setUpload] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  const t = q.trim().toLowerCase();
  const list = (lib?.list ?? []).filter((s) => !t || `${s.name} ${s.words} ${s.tags.join(" ")}`.toLowerCase().includes(t));
  return (
    <div className="fixed inset-0 z-[190] flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Choose a sticker" className="w-full max-w-3xl rounded-[14px] bg-offwhite p-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-[1.1rem] font-extrabold">Choose a sticker</p>
          <input type="search" className="adm-field max-w-xs" placeholder="Search name, words, tags" aria-label="Search stickers" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <button type="button" className="adm-btn adm-btn-quiet" aria-pressed={upload} onClick={() => setUpload((v) => !v)}>
            Upload new
          </button>
          <button type="button" className="adm-btn adm-btn-quiet ml-auto" onClick={onClose}>
            Close
          </button>
        </div>
        {upload ? (
          <div className="mt-4">
            <StickerUpload onDone={() => setUpload(false)} />
          </div>
        ) : null}
        {!lib ? (
          <p className="mt-4">Loading…</p>
        ) : (
          <ul className="mt-4 grid max-h-[60vh] grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-5">
            {list.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(lib.map[s.id]);
                    onClose();
                  }}
                  className="grid w-full gap-1 rounded-[12px] bg-white p-2 text-left hover:ring-2 hover:ring-blue"
                >
                  <img src={s.src} alt="" loading="lazy" className="aspect-square w-full object-contain" />
                  <span className="truncate text-xs font-bold">{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
