"use client";
/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CHARACTER_IDS,
  DEFAULT_SITE,
  EYES,
  MOUTHS,
  PAGES,
  READY_TYPES,
  TEXT_COLORS,
  TEXT_SIZES,
  TONES,
  TONE_HEX,
  COLOR_HEX,
  TYPES,
  type NavItem,
  type PageKey,
  type PageLayout,
  type SectionConf,
  type SiteLayout,
  type StickerPlace,
  type TextStyle,
} from "@/content/page-layout";
import { STICKER_PACKS } from "@/content/stickers";
import { CHARACTER_NAMES } from "@/components/brand/Character";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";
import { fail, useAdminApi } from "./kit";
import { StickerUpload, useStickerLib } from "./stickers/lib";

/*
 * Page editor (round 2, step 8). The page itself sits in two frames, computer and phone,
 * side by side. Click words to type, click a section to change it, drag stickers in from
 * the drawer. Nothing is live until Publish (owner only). Undo, redo, history, share link.
 */

type Key = PageKey | "site";
type Doc = { layout?: PageLayout; copy: Record<string, string>; site?: SiteLayout };
type Sel = { section?: string; slot?: string; sticker?: string };
type Checks = { overlaps: { section: string; id: string; covers: "button" | "text" }[]; contrast: { section: string; slot: string; ratio: number } | null };

type DrawerItem = { sticker?: string; src: string; alt: string; ratio: number; label: string };
const PACK_GROUPS: { group: string; items: DrawerItem[] }[] = STICKER_PACKS.map((p) => ({ group: `${p.name} (free ones)`, items: p.free.map((s) => ({ src: s.src, alt: s.name, ratio: s.w / s.h, label: s.name })) }));

const uid = () => Math.random().toString(36).slice(2, 10);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

function Frame({ path, phone, frameRef, onLoad }: { path: string; phone: boolean; frameRef: (el: HTMLIFrameElement | null) => void; onLoad: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const W = phone ? 390 : 1280;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [W]);
  const H = phone ? 1600 : 1900;
  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="text-xs font-bold text-indigo/65">{phone ? "Phone" : "Computer"}</span>
      <div ref={box} className="w-full overflow-hidden rounded-[12px] border border-indigo/15 bg-white" style={{ height: Math.min(H * scale, phone ? 900 : 900) }}>
        <iframe ref={frameRef} src={`${path}${path.includes("?") ? "&" : "?"}mb-edit=1`} title={`Page on a ${phone ? "phone" : "computer"}`} onLoad={onLoad} className="block origin-top-left border-0" style={{ width: W, height: Math.min(H, (phone ? 900 : 900) / scale), transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}

function Swatches({ value, onChange, list = TONES as readonly string[], hex = TONE_HEX as Record<string, string> }: { value?: string; onChange: (v: string | undefined) => void; list?: readonly string[]; hex?: Record<string, string> }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" className={`h-8 rounded-full border border-indigo/20 px-2 text-xs font-bold ${!value ? "ring-2 ring-indigo" : ""}`} onClick={() => onChange(undefined)}>
        As designed
      </button>
      {list.map((t) => (
        <button key={t} type="button" title={t} aria-label={t} aria-pressed={value === t} onClick={() => onChange(t)} className={`h-8 w-8 rounded-full border border-indigo/20 ${value === t ? "ring-2 ring-indigo ring-offset-1" : ""}`} style={{ background: hex[t] }} />
      ))}
    </div>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => <p className="text-xs font-extrabold uppercase tracking-wide text-indigo/60">{children}</p>;

function NavEditor({ items, onChange, title }: { items: NavItem[]; onChange: (n: NavItem[]) => void; title: string }) {
  const set = (i: number, p: Partial<NavItem>) => onChange(items.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: -1 | 1) => {
    const n = [...items];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  return (
    <div className="grid gap-2">
      <Label>{title}</Label>
      {items.map((n, i) => (
        <div key={i} className={`grid gap-1.5 rounded-[10px] border border-indigo/12 p-2 ${n.hidden ? "opacity-50" : ""}`}>
          <div className="flex gap-1.5">
            <input className="adm-field !min-h-9" value={n.label} maxLength={40} onChange={(e) => set(i, { label: e.target.value })} aria-label="Name" />
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !px-2" onClick={() => move(i, -1)} aria-label="Up">
              ↑
            </button>
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !px-2" onClick={() => move(i, 1)} aria-label="Down">
              ↓
            </button>
          </div>
          <div className="flex gap-1.5">
            <input className="adm-field !min-h-9" value={n.href} maxLength={300} onChange={(e) => set(i, { href: e.target.value })} aria-label="Link" placeholder="/page or https://…" />
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !px-2 text-xs" onClick={() => set(i, { hidden: !n.hidden })}>
              {n.hidden ? "Show" : "Hide"}
            </button>
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !px-2" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove">
              ✕
            </button>
          </div>
        </div>
      ))}
      {items.length < 8 ? (
        <button type="button" className="adm-btn adm-btn-quiet justify-self-start !min-h-9" onClick={() => onChange([...items, { label: "New link", href: "/" }])}>
          + Add a link
        </button>
      ) : null}
    </div>
  );
}

export function PageEditor() {
  const { call, send } = useAdminApi();
  const { lib } = useStickerLib();
  const [upOpen, setUpOpen] = useState(false);
  const DRAWER = useMemo(() => [{ group: "Sticker library", items: (lib?.list ?? []).map((s) => ({ sticker: s.id, src: s.src, alt: s.words, ratio: s.w / s.h, label: s.name })) }, ...PACK_GROUPS], [lib]);
  const libMap = useRef(lib?.map);
  libMap.current = lib?.map;
  const [key, setKey] = useState<Key>("home");
  const [doc, setDoc] = useState<Doc | null>(null);
  const [live, setLive] = useState<Doc | null>(null);
  const [role, setRole] = useState<"admin" | "editor">("editor");
  const [past, setPast] = useState<Doc[]>([]);
  const [future, setFuture] = useState<Doc[]>([]);
  const [sel, setSel] = useState<Sel>({});
  const [checks, setChecks] = useState<Checks>({ overlaps: [], contrast: null });
  const [status, setStatus] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [history, setHistory] = useState<{ id: string; created_at: string; created_by: string | null }[] | null>(null);
  const [share, setShare] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const frames = useRef<(HTMLIFrameElement | null)[]>([]);
  const dirty = useRef(false);
  const docRef = useRef(doc);
  docRef.current = doc;
  const selRef = useRef(sel);
  selRef.current = sel;

  const page: PageKey = key === "site" ? "home" : key;
  const path = PAGES[page].path;

  // Load a page (its draft if there is one).
  useEffect(() => {
    setDoc(null);
    setSel({});
    setPast([]);
    setFuture([]);
    call(`/api/admin/pages?key=${key}`)
      .then((d) => {
        setRole(d.role);
        const l: Doc = { copy: {}, ...d.live };
        setLive(l);
        setDoc(clone({ copy: {}, ...(d.draft ?? d.live) }));
        setStatus(d.draft ? "Draft: not live yet" : "");
      })
      .catch(fail);
  }, [key, call]);

  // Send the draft to both frames.
  const push = useCallback(() => {
    const d = docRef.current;
    if (!d) return;
    for (const f of frames.current) f?.contentWindow?.postMessage({ mb: true, type: "state", layout: d.layout, copy: d.copy, site: d.site, selected: selRef.current, stickers: libMap.current }, window.location.origin);
  }, []);
  useEffect(push, [doc, sel, push, lib]);

  /** Every change goes through here: history for undo, then autosave. */
  const change = useCallback((fn: (d: Doc) => void) => {
    setDoc((cur) => {
      if (!cur) return cur;
      const next = clone(cur);
      fn(next);
      setPast((p) => [...p.slice(-60), cur]);
      setFuture([]);
      dirty.current = true;
      return next;
    });
  }, []);
  const undo = () => {
    if (!past.length || !doc) return;
    setFuture((f) => [doc, ...f]);
    setDoc(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    dirty.current = true;
  };
  const redo = () => {
    if (!future.length || !doc) return;
    setPast((p) => [...p, doc]);
    setDoc(future[0]);
    setFuture((f) => f.slice(1));
    dirty.current = true;
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  // Autosave the draft.
  useEffect(() => {
    if (!doc || !dirty.current) return;
    const t = setTimeout(async () => {
      try {
        setStatus("Saving…");
        await send("/api/admin/pages", "POST", { action: "draft", key, data: doc });
        dirty.current = false;
        setStatus(`Draft saved ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}. Not live yet.`);
      } catch (e) {
        setStatus(`Not saved: ${(e as Error).message}`);
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [doc, key, send]);

  const sec = (id?: string) => doc?.layout?.sections.find((s) => s.id === id);
  const upd = (id: string, fn: (s: SectionConf) => void) =>
    change((d) => {
      const s = d.layout?.sections.find((x) => x.id === id);
      if (s) fn(s);
    });

  // Messages from the frames.
  useEffect(() => {
    const on = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin || !ev.data?.mb) return;
      const m = ev.data;
      if (m.type === "ready") push();
      if (m.type === "select") {
        if (m.section === "@menu" || m.section === "@footer") {
          if (key !== "site") toast("The menu and footer are under “Menu and footer” in the page list.");
          return;
        }
        setSel({ section: m.section, slot: m.slot, sticker: m.sticker });
      }
      if (m.type === "text")
        change((d) => {
          if (m.copyKey) d.copy[m.copyKey] = m.value;
          else {
            const s = d.layout?.sections.find((x) => x.id === m.section);
            if (s) s.text = { ...(s.text ?? {}), [m.slot]: m.value };
          }
        });
      if (m.type === "sticker-move")
        change((d) => {
          const st = d.layout?.sections.find((x) => x.id === m.section)?.stickers?.find((x) => x.id === m.id);
          if (!st) return;
          if (m.phone) Object.assign(st, { mx: m.x, my: m.y });
          else Object.assign(st, { x: m.x, y: m.y });
        });
      if (m.type === "sticker-add") addSticker(m.section, m.sticker, m.x, m.y, m.phone);
      if (m.type === "checks") setChecks({ overlaps: m.overlaps ?? [], contrast: m.contrast ?? null });
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  });

  function addSticker(section: string, s: { sticker?: string; src: string; alt: string; ratio: number }, x = 85, y = 25, phone = false) {
    const target = sec(section);
    if (!target) return toast("Pick a section first.");
    if ((target.stickers?.length ?? 0) >= 12) return toast("Twelve stickers is the most for one section.");
    const id = uid();
    const place: StickerPlace = { id, ...(s.sticker ? { sticker: s.sticker } : {}), src: s.src, alt: s.alt, ratio: Math.round(s.ratio * 1000) / 1000, x: phone ? 80 : x, y: phone ? 20 : y, mx: phone ? x : 75, my: phone ? y : 12, w: 180, mw: 110, tilt: 4, z: "front", act: "still", show: "both" };
    upd(section, (c) => {
      c.stickers = [...(c.stickers ?? []), place];
    });
    setSel({ section, sticker: id });
  }

  async function publish() {
    if (!doc) return;
    if (role !== "admin") return toast("Only the owner can publish. Your draft is saved.");
    const warn = [...checks.overlaps.map((o) => `A sticker covers ${o.covers === "button" ? "a button" : "words"}.`), ...(checks.contrast && checks.contrast.ratio < 4.5 ? ["Some words are hard to read on their background."] : [])];
    if (!window.confirm(`${warn.length ? `Before publishing:\n- ${warn.join("\n- ")}\n\n` : ""}Publish this page? Visitors will see it within a minute.`)) return;
    setBusy(true);
    try {
      await send("/api/admin/pages", "POST", { action: "publish", key, data: doc });
      dirty.current = false;
      setLive(clone(doc));
      setStatus("Published. It's live.");
      toast("Published.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    if (!live || !window.confirm("Throw away the draft and go back to the live page?")) return;
    await send("/api/admin/pages", "POST", { action: "discard", key }).catch(fail);
    change((d) => {
      Object.assign(d, clone(live));
    });
    dirty.current = false;
    setStatus("");
  }

  const selSec = sec(sel.section);
  const info = selSec ? TYPES[selSec.type] : null;
  const selSticker = selSec?.stickers?.find((s) => s.id === sel.sticker);
  const isBtn = sel.slot?.startsWith("btn:");
  const slot = sel.slot && !isBtn ? sel.slot : null;
  const btnSlot = isBtn ? sel.slot!.slice(4) : null;
  const sections = doc?.layout?.sections ?? [];
  const hasChar = Boolean(info?.character || selSec?.type === "header");
  const stickerWarn = useMemo(() => checks.overlaps.filter((o) => o.section === sel.section), [checks, sel.section]);

  const moveSec = (i: number, d: -1 | 1) =>
    change((x) => {
      const l = x.layout!.sections;
      const j = i + d;
      if (j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]];
    });

  const [dragIdx, setDragIdx] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#eeebe4]">
      {/* Top bar */}
      <header className="flex min-h-14 flex-wrap items-center gap-2 border-b border-indigo/12 bg-white px-3 py-2">
        <a href="/admin?tab=overview" className="adm-btn adm-btn-quiet !min-h-9">
          ← Dashboard
        </a>
        <select className="adm-field !min-h-9 !w-auto" value={key} onChange={(e) => setKey(e.target.value as Key)} aria-label="Page">
          {(Object.keys(PAGES) as PageKey[]).map((k) => (
            <option key={k} value={k}>
              {PAGES[k].label}
            </option>
          ))}
          <option value="site">Menu and footer</option>
        </select>
        <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)">
          ↶ Undo
        </button>
        <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Shift+Z)">
          ↷ Redo
        </button>
        <span className="text-sm text-indigo/65" role="status">
          {status}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {key !== "site" ? (
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9" aria-pressed={drawer} onClick={() => setDrawer((v) => !v)}>
              Stickers
            </button>
          ) : null}
          <button
            type="button"
            className="adm-btn adm-btn-quiet !min-h-9"
            onClick={async () => {
              try {
                await send("/api/admin/pages", "POST", { action: "draft", key, data: doc });
                const r = await send<{ token: string }>("/api/admin/pages", "POST", { action: "preview", key });
                setShare(`${window.location.origin}${path}?mb-draft=${r.token}`);
              } catch (e) {
                fail(e);
              }
            }}
          >
            Share draft
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-quiet !min-h-9"
            onClick={() =>
              call(`/api/admin/pages?key=${key}&versions=1`)
                .then((d) => setHistory(d.versions))
                .catch(fail)
            }
          >
            History
          </button>
          <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={discard}>
            Throw away draft
          </button>
          <button type="button" className="adm-btn !min-h-9" onClick={publish} disabled={busy || role !== "admin"} title={role !== "admin" ? "Only the owner can publish" : ""}>
            {busy ? "Publishing…" : role === "admin" ? "Publish" : "Owner publishes"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left: sections, or the menu and footer */}
        <aside className="w-[290px] shrink-0 overflow-y-auto border-r border-indigo/12 bg-white p-4">
          {!doc ? (
            <p className="text-sm text-indigo/65">Loading…</p>
          ) : key === "site" ? (
            <div className="grid gap-5">
              <p className="text-sm text-indigo/65">The menu and footer show on every page. The homepage on the right shows your changes.</p>
              <NavEditor title="Menu" items={doc.site?.nav ?? DEFAULT_SITE.nav} onChange={(nav) => change((d) => void (d.site = { ...(d.site ?? DEFAULT_SITE), nav }))} />
              {(doc.site?.footer ?? DEFAULT_SITE.footer).map((col, ci) => (
                <div key={ci} className="grid gap-2">
                  <input className="adm-field !min-h-9 font-bold" value={col.title} maxLength={30} aria-label="Footer column title" onChange={(e) => change((d) => void ((d.site = d.site ?? clone(DEFAULT_SITE)).footer[ci].title = e.target.value))} />
                  <NavEditor title={`Footer column ${ci + 1}`} items={col.links} onChange={(links) => change((d) => void ((d.site = d.site ?? clone(DEFAULT_SITE)).footer[ci].links = links))} />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-4">
              <div>
                <Label>Sections</Label>
                <ul className="mt-2 grid gap-1">
                  {sections.map((s, i) => (
                    <li
                      key={s.id}
                      draggable
                      onDragStart={() => setDragIdx(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIdx === null || dragIdx === i) return;
                        change((d) => {
                          const l = d.layout!.sections;
                          const [x] = l.splice(dragIdx, 1);
                          l.splice(i, 0, x);
                        });
                        setDragIdx(null);
                      }}
                      className={`flex items-center gap-1 rounded-[10px] border px-2 py-1.5 text-sm ${sel.section === s.id ? "border-[#ff6a3d] bg-[#ff6a3d]/10" : "border-indigo/10"} ${s.hidden ? "opacity-50" : ""}`}
                    >
                      <span className="cursor-grab text-indigo/40" aria-hidden>
                        ⋮⋮
                      </span>
                      <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold" onClick={() => setSel({ section: s.id })}>
                        {TYPES[s.type]?.label}
                        {s.type === "fixed" ? ` (${s.id})` : ""}
                      </button>
                      <button type="button" className="px-1" onClick={() => moveSec(i, -1)} aria-label="Move up">
                        ↑
                      </button>
                      <button type="button" className="px-1" onClick={() => moveSec(i, 1)} aria-label="Move down">
                        ↓
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <Label>Add a section</Label>
                <div className="mt-2 grid gap-1">
                  {READY_TYPES.map((t) => (
                    <button
                      key={t.type}
                      type="button"
                      className="adm-btn adm-btn-quiet !min-h-9 justify-start"
                      onClick={() => {
                        const id = `${t.type.split(".")[1]}-${uid().slice(0, 5)}`;
                        change((d) => {
                          const l = d.layout!.sections;
                          const at = sel.section ? l.findIndex((x) => x.id === sel.section) + 1 : l.length;
                          l.splice(at, 0, { id, type: t.type });
                        });
                        setSel({ section: id });
                      }}
                    >
                      + {t.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-indigo/60">Added below the section you picked.</p>
              </div>
            </div>
          )}
        </aside>

        {/* Middle: the page on a computer and a phone */}
        <main className="min-w-0 flex-1 overflow-y-auto p-4">
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <Frame key={`d-${key}`} path={path} phone={false} frameRef={(el) => (frames.current[0] = el)} onLoad={push} />
            <Frame key={`p-${key}`} path={path} phone frameRef={(el) => (frames.current[1] = el)} onLoad={push} />
          </div>
          <p className="mt-3 text-xs text-indigo/60">Click words to change them. Click a section to change its colour, character or buttons. Drag stickers in from the Stickers drawer. Phone positions are set in the phone view.</p>
        </main>

        {/* Right: what's picked */}
        {key !== "site" ? (
          <aside className="w-[310px] shrink-0 overflow-y-auto border-l border-indigo/12 bg-white p-4">
            {drawer ? (
              <div className="grid gap-4">
                <div className="flex items-center justify-between">
                  <Label>Sticker drawer</Label>
                  <button type="button" className="text-sm font-bold underline" onClick={() => setDrawer(false)}>
                    Close
                  </button>
                </div>
                <p className="text-xs text-indigo/60">Drag a sticker onto the page, or pick a section and click a sticker. Pack stickers here are the free ones: the paid ones stay in their packs.</p>
                <button type="button" className="adm-btn adm-btn-quiet !min-h-9" aria-pressed={upOpen} onClick={() => setUpOpen((v) => !v)}>
                  Upload a new sticker
                </button>
                {upOpen ? <StickerUpload onDone={() => setUpOpen(false)} /> : null}
                {DRAWER.map((g) => (
                  <div key={g.group}>
                    <p className="mb-1.5 text-xs font-bold">{g.group}</p>
                    <div className="grid grid-cols-4 gap-2">
                      {g.items.map((s) => (
                        <button
                          key={s.src}
                          type="button"
                          draggable
                          title={s.label}
                          onDragStart={(e) => e.dataTransfer.setData("application/x-mb-sticker", JSON.stringify({ sticker: s.sticker, src: s.src, alt: s.alt, ratio: s.ratio }))}
                          onClick={() => (sel.section ? addSticker(sel.section, s) : toast("Pick a section first, or drag the sticker onto the page."))}
                          className="grid aspect-square place-items-center rounded-[10px] bg-offwhite p-1 hover:bg-paleyellow"
                        >
                          <img src={s.src} alt={s.label} loading="lazy" className="max-h-full max-w-full object-contain" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : !selSec ? (
              <p className="text-sm text-indigo/65">Click a section on the page, or in the list, to change it.</p>
            ) : (
              <div className="grid gap-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-extrabold">{info?.label}</p>
                  <div className="flex gap-1">
                    {!info?.fixed ? (
                      <button type="button" className="adm-btn adm-btn-quiet !min-h-8 !px-2 text-xs" onClick={() => upd(selSec.id, (c) => void (c.hidden = !c.hidden))}>
                        {selSec.hidden ? "Show" : "Hide"}
                      </button>
                    ) : null}
                    {info?.ready ? (
                      <>
                        <button
                          type="button"
                          className="adm-btn adm-btn-quiet !min-h-8 !px-2 text-xs"
                          onClick={() => {
                            const id = `${selSec.type.split(".")[1]}-${uid().slice(0, 5)}`;
                            change((d) => {
                              const l = d.layout!.sections;
                              const i = l.findIndex((x) => x.id === selSec.id);
                              l.splice(i + 1, 0, { ...clone(selSec), id, stickers: (selSec.stickers ?? []).map((s) => ({ ...s, id: uid() })) });
                            });
                            setSel({ section: id });
                          }}
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn-danger !min-h-8 !px-2 text-xs"
                          onClick={() => {
                            if (!window.confirm("Delete this section?")) return;
                            change((d) => void (d.layout!.sections = d.layout!.sections.filter((x) => x.id !== selSec.id)));
                            setSel({});
                          }}
                        >
                          Delete
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                {checks.contrast && checks.contrast.section === selSec.id && checks.contrast.ratio < 4.5 ? (
                  <p role="alert" className="rounded-[10px] bg-[#ff6a3d]/15 p-2.5 text-sm font-semibold text-[#b3320b]">
                    Some words here are hard to read on this background (contrast {checks.contrast.ratio}:1, needs 4.5). Pick another background or text colour.
                  </p>
                ) : null}
                {stickerWarn.length ? (
                  <p role="alert" className="rounded-[10px] bg-[#ff6a3d]/15 p-2.5 text-sm font-semibold text-[#b3320b]">
                    {stickerWarn.some((w) => w.covers === "button") ? "A sticker covers a button or a box people type in. Move it: it must never block a tap." : "A sticker covers words. Move it so the text can be read."}
                  </p>
                ) : null}

                {selSticker ? (
                  <div className="grid gap-3 rounded-[12px] border border-[#ff6a3d]/40 p-3">
                    <div className="flex items-center justify-between">
                      <Label>Sticker</Label>
                      <img src={selSticker.src} alt="" className="h-10 w-10 object-contain" />
                    </div>
                    {selSticker.paid ? <p className="text-sm font-bold text-[#b3320b]">This one is from the paid part of a pack. Visitors will see it free.</p> : null}
                    {(
                      [
                        ["w", "Width on a computer", 60, 280],
                        ["mw", "Width on a phone", 60, 280],
                        ["tilt", "Tilt", -30, 30],
                      ] as const
                    ).map(([k, label, min, max]) => (
                      <label key={k} className="grid gap-1 text-sm font-semibold">
                        {label}: {selSticker[k]}
                        {k === "tilt" ? "°" : "px"}
                        <input type="range" min={min} max={max} value={selSticker[k]} onChange={(e) => upd(selSec.id, (c) => void Object.assign(c.stickers!.find((x) => x.id === selSticker.id)!, { [k]: Number(e.target.value) }))} className="accent-[#1a0b4b]" />
                      </label>
                    ))}
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <label className="grid gap-1 font-semibold">
                        Layer
                        <select className="adm-field !min-h-9" value={selSticker.z} onChange={(e) => upd(selSec.id, (c) => void (c.stickers!.find((x) => x.id === selSticker.id)!.z = e.target.value as "front"))} disabled={selSec.type === "fixed"}>
                          <option value="front">In front</option>
                          <option value="behind">Behind the words</option>
                        </select>
                      </label>
                      <label className="grid gap-1 font-semibold">
                        Shows on
                        <select className="adm-field !min-h-9" value={selSticker.show} onChange={(e) => upd(selSec.id, (c) => void (c.stickers!.find((x) => x.id === selSticker.id)!.show = e.target.value as "both"))}>
                          <option value="both">Both</option>
                          <option value="desktop">Computer only</option>
                          <option value="phone">Phone only</option>
                        </select>
                      </label>
                    </div>
                    <label className="grid gap-1 text-sm font-semibold">
                      What it does
                      <select className="adm-field !min-h-9" value={selSticker.act} onChange={(e) => upd(selSec.id, (c) => void (c.stickers!.find((x) => x.id === selSticker.id)!.act = e.target.value as "still"))}>
                        <option value="still">Stays still</option>
                        <option value="wobble">Wobbles on hover</option>
                        <option value="peel">Peels off on tap</option>
                        <option value="link">Opens a link</option>
                      </select>
                    </label>
                    {selSticker.act === "link" ? <input className="adm-field !min-h-9" placeholder="/templates or https://…" value={selSticker.href ?? ""} onChange={(e) => upd(selSec.id, (c) => void (c.stickers!.find((x) => x.id === selSticker.id)!.href = e.target.value))} aria-label="Link" /> : null}
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {(["from", "until"] as const).map((k) => (
                        <label key={k} className="grid gap-1 font-semibold">
                          {k === "from" ? "From" : "Until"}
                          <input type="date" className="adm-field !min-h-9" value={selSticker[k] ?? ""} onChange={(e) => upd(selSec.id, (c) => void (c.stickers!.find((x) => x.id === selSticker.id)![k] = e.target.value || undefined))} />
                        </label>
                      ))}
                    </div>
                    <p className="text-xs text-indigo/60">Drag it on the page to move it. Move it in the phone view for the phone position.</p>
                    <button type="button" className="adm-btn adm-btn-danger !min-h-9" onClick={() => (upd(selSec.id, (c) => void (c.stickers = c.stickers!.filter((x) => x.id !== selSticker.id))), setSel({ section: selSec.id }))}>
                      Remove sticker
                    </button>
                  </div>
                ) : null}

                {slot ? (
                  <div className="grid gap-2 rounded-[12px] border border-blue/30 p-3">
                    <Label>Text style</Label>
                    <div className="flex flex-wrap gap-1">
                      {TEXT_SIZES.map((z) => (
                        <button key={z} type="button" className="adm-chip !min-h-8 text-xs" aria-pressed={selSec.styles?.[slot]?.size === z} onClick={() => upd(selSec.id, (c) => void (c.styles = { ...(c.styles ?? {}), [slot]: { ...(c.styles?.[slot] ?? {}), size: c.styles?.[slot]?.size === z ? undefined : z } }))}>
                          {z}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {([500, 700, 800] as const).map((w) => (
                        <button key={w} type="button" className="adm-chip !min-h-8 text-xs" aria-pressed={selSec.styles?.[slot]?.weight === w} onClick={() => upd(selSec.id, (c) => void (c.styles = { ...(c.styles ?? {}), [slot]: { ...(c.styles?.[slot] ?? {}), weight: c.styles?.[slot]?.weight === w ? undefined : w } }))}>
                          {w === 500 ? "Regular" : w === 700 ? "Bold" : "Extra bold"}
                        </button>
                      ))}
                      {(["left", "center", "right"] as const).map((a) => (
                        <button key={a} type="button" className="adm-chip !min-h-8 text-xs" aria-pressed={selSec.styles?.[slot]?.align === a} onClick={() => upd(selSec.id, (c) => void (c.styles = { ...(c.styles ?? {}), [slot]: { ...(c.styles?.[slot] ?? {}), align: c.styles?.[slot]?.align === a ? undefined : a } }))}>
                          {a === "center" ? "Centre" : a[0].toUpperCase() + a.slice(1)}
                        </button>
                      ))}
                    </div>
                    <Swatches value={selSec.styles?.[slot]?.color} list={TEXT_COLORS} hex={COLOR_HEX} onChange={(v) => upd(selSec.id, (c) => void (c.styles = { ...(c.styles ?? {}), [slot]: { ...(c.styles?.[slot] ?? {}), color: v as TextStyle["color"] } }))} />
                    <button type="button" className="justify-self-start text-xs font-bold underline" onClick={() => upd(selSec.id, (c) => void (c.styles && delete c.styles[slot]))}>
                      Back to the design
                    </button>
                  </div>
                ) : null}

                {btnSlot ? (
                  <div className="grid gap-2 rounded-[12px] border border-blue/30 p-3">
                    <Label>Button</Label>
                    <input className="adm-field !min-h-9" placeholder="Words on the button" value={selSec.buttons?.[btnSlot]?.label ?? ""} onChange={(e) => upd(selSec.id, (c) => void (c.buttons = { ...(c.buttons ?? {}), [btnSlot]: { ...(c.buttons?.[btnSlot] ?? {}), label: e.target.value } }))} aria-label="Button words" />
                    <input className="adm-field !min-h-9" placeholder="Link: /page or https://…" value={selSec.buttons?.[btnSlot]?.href ?? ""} onChange={(e) => upd(selSec.id, (c) => void (c.buttons = { ...(c.buttons ?? {}), [btnSlot]: { ...(c.buttons?.[btnSlot] ?? {}), href: e.target.value } }))} aria-label="Button link" />
                    <div className="flex gap-1">
                      {(["main", "second"] as const).map((st) => (
                        <button key={st} type="button" className="adm-chip !min-h-8 text-xs" aria-pressed={selSec.buttons?.[btnSlot]?.style === st} onClick={() => upd(selSec.id, (c) => void (c.buttons = { ...(c.buttons ?? {}), [btnSlot]: { ...(c.buttons?.[btnSlot] ?? {}), style: st } }))}>
                          {st === "main" ? "Main style" : "Second style"}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-indigo/60">Empty fields keep the design&apos;s words and link. The colour follows the background.</p>
                  </div>
                ) : null}

                {info?.canTone ? (
                  <div className="grid gap-2">
                    <Label>Background</Label>
                    <Swatches value={selSec.tone} onChange={(v) => upd(selSec.id, (c) => void (c.tone = v as SectionConf["tone"]))} />
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input type="checkbox" checked={selSec.pattern ?? Boolean(info.pattern && !info.ready)} onChange={(e) => upd(selSec.id, (c) => void (c.pattern = e.target.checked))} className="accent-[#1a0b4b]" />
                      Pattern
                    </label>
                  </div>
                ) : null}

                {info && !info.fixed ? (
                  <div className="grid gap-2">
                    <Label>Text position</Label>
                    <div className="flex gap-1">
                      {(["left", "center", "right"] as const).map((a) => (
                        <button key={a} type="button" className="adm-chip !min-h-8 text-xs" aria-pressed={selSec.align === a} onClick={() => upd(selSec.id, (c) => void (c.align = c.align === a ? undefined : a))}>
                          {a === "center" ? "Centre" : a[0].toUpperCase() + a.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {hasChar ? (
                  <div className="grid gap-2">
                    <Label>Character</Label>
                    <select className="adm-field !min-h-9" value={selSec.character?.id ?? ""} onChange={(e) => upd(selSec.id, (c) => void (c.character = { ...(c.character ?? {}), id: (e.target.value || undefined) as never }))}>
                      <option value="">As designed</option>
                      {CHARACTER_IDS.map((id) => (
                        <option key={id} value={id}>
                          {CHARACTER_NAMES[id]}
                          {id === "cog-sitting" ? " (sitting)" : ""}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <select className="adm-field !min-h-9" value={selSec.character?.eyes ?? ""} onChange={(e) => upd(selSec.id, (c) => void (c.character = { ...(c.character ?? {}), eyes: e.target.value || undefined }))} aria-label="Eyes">
                        <option value="">Eyes: as designed</option>
                        {EYES.map((x) => (
                          <option key={x} value={x}>
                            Eyes: {x}
                          </option>
                        ))}
                      </select>
                      <select className="adm-field !min-h-9" value={selSec.character?.mouth ?? ""} onChange={(e) => upd(selSec.id, (c) => void (c.character = { ...(c.character ?? {}), mouth: e.target.value || undefined }))} aria-label="Mouth">
                        <option value="">Mouth: as designed</option>
                        {MOUTHS.map((x) => (
                          <option key={x} value={x}>
                            Mouth: {x}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <button type="button" className="adm-chip !min-h-8 text-xs" onClick={() => upd(selSec.id, (c) => void (c.character = { ...(c.character ?? {}), side: (c.character?.side ?? info?.side ?? "right") === "right" ? "left" : "right" }))}>
                        Swap sides
                      </button>
                      {(
                        [
                          ["←", -8, 0],
                          ["→", 8, 0],
                          ["↑", 0, -8],
                          ["↓", 0, 8],
                        ] as const
                      ).map(([l, dx, dy]) => (
                        <button key={l} type="button" className="adm-chip !min-h-8 !px-2.5 text-xs" aria-label={`Nudge ${l}`} onClick={() => upd(selSec.id, (c) => void (c.character = { ...(c.character ?? {}), nudge: { x: (c.character?.nudge?.x ?? 0) + dx, y: (c.character?.nudge?.y ?? 0) + dy } }))}>
                          {l}
                        </button>
                      ))}
                      <button type="button" className="text-xs font-bold underline" onClick={() => upd(selSec.id, (c) => void delete c.character)}>
                        Reset
                      </button>
                    </div>
                    <p className="text-xs text-indigo/60">Nudges move 8px at a time.</p>
                  </div>
                ) : null}

                {selSec.stickers?.length ? (
                  <div className="grid gap-1.5">
                    <Label>Stickers here</Label>
                    <div className="flex flex-wrap gap-2">
                      {selSec.stickers.map((s) => (
                        <button key={s.id} type="button" onClick={() => setSel({ section: selSec.id, sticker: s.id })} className={`h-12 w-12 rounded-[8px] bg-offwhite p-1 ${sel.sticker === s.id ? "ring-2 ring-[#ff6a3d]" : ""}`} aria-label={s.alt}>
                          <img src={s.src} alt="" className="h-full w-full object-contain" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => setDrawer(true)}>
                  <Icon name="sparkles" size={15} /> Add a sticker
                </button>
              </div>
            )}
          </aside>
        ) : null}
      </div>

      {share ? (
        <div className="fixed inset-0 z-[150] grid place-items-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && setShare(null)}>
          <div role="dialog" aria-modal="true" aria-label="Share draft" className="w-full max-w-lg rounded-[14px] bg-offwhite p-5">
            <p className="font-extrabold">Share this draft</p>
            <p className="mt-1 text-sm">Anyone with the link sees the draft of this page. It isn&apos;t in Google.</p>
            <div className="mt-3 flex gap-2">
              <input className="adm-field" readOnly value={share} onFocus={(e) => e.currentTarget.select()} aria-label="Private link" />
              <button type="button" className="adm-btn shrink-0" onClick={() => navigator.clipboard.writeText(share).then(() => toast("Link copied."))}>
                Copy
              </button>
            </div>
            <div className="mt-3 flex justify-between">
              <button
                type="button"
                className="text-sm font-bold underline"
                onClick={async () => {
                  if (!window.confirm("Make a new link? The old one stops working.")) return;
                  const r = await send<{ token: string }>("/api/admin/pages", "POST", { action: "preview", key, renew: true });
                  setShare(`${window.location.origin}${path}?mb-draft=${r.token}`);
                }}
              >
                New link
              </button>
              <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setShare(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {history ? (
        <div className="fixed inset-0 z-[150] grid place-items-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && setHistory(null)}>
          <div role="dialog" aria-modal="true" aria-label="History" className="w-full max-w-lg rounded-[14px] bg-offwhite p-5">
            <p className="font-extrabold">Published versions</p>
            {history.length ? null : <p className="mt-2 text-sm">Nothing published from the editor yet.</p>}
            <ul className="mt-3 grid max-h-[60vh] gap-2 overflow-y-auto">
              {history.map((v) => (
                <li key={v.id} className="flex items-center gap-3 rounded-[10px] bg-white p-3 text-sm">
                  <span className="flex-1">
                    {new Date(v.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {v.created_by ? ` · ${v.created_by}` : ""}
                  </span>
                  <button
                    type="button"
                    className="adm-btn adm-btn-quiet !min-h-9"
                    onClick={async () => {
                      try {
                        const d = await call(`/api/admin/pages?key=${key}&version=${v.id}`);
                        change((x) => void Object.assign(x, clone({ copy: {}, ...d.data })));
                        setHistory(null);
                        toast("Restored into the draft. Publish to make it live.");
                      } catch (e) {
                        fail(e);
                      }
                    }}
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="adm-btn adm-btn-quiet mt-3" onClick={() => setHistory(null)}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
