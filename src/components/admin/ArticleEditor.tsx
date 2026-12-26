"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TOOLS } from "@/content/tools";
import { AI_TAGS, BLOG_TAGS, TEMPLATE_TYPES, type Kind, type Pic } from "@/content/types";
import { KIND_PATH } from "@/content";
import { blocksToDoc, docLinks, docPictures, emptyDoc, type Doc } from "@/content/doc";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";
import { Chips, fail, Field, Select, slugify, TextArea, TextInput, Toggle, useAdminApi, type Item } from "./kit";
import { WritingEditor, type WritingHandle } from "./editor/WritingEditor";
import { ArrangeView } from "./editor/ArrangeView";
import { isArranged, readingCheck } from "@/content/arrange";
import { PictureField } from "./pictures/PictureField";
import { FileRow } from "./TemplateFiles";

/*
 * The writing screen (round 2 "Writing editor"): a 760px page in the middle, the
 * toolbar on top, settings in a side panel that closes, and a focus button that hides
 * everything else. Saves by itself every few seconds. A live page keeps showing the
 * published version until "Update the live page"; drafts can be previewed on phone
 * and desktop and shared with a private link.
 */

const TOOL_OPTIONS = Object.entries(TOOLS).map(([value, t]) => ({ value, label: t.label }));
const FORMATS = ["PDF", "Notion", "Docs", "Sheets", "Canva", "ZIP"].map((v) => ({ value: v, label: v }));
const today = () => new Date().toISOString().slice(0, 10);

const META: Record<Kind, { one: string; field: "title" | "name"; summary: "hook" | "line" | "what"; summaryLabel: string }> = {
  blog: { one: "post", field: "title", summary: "hook", summaryLabel: "One-line hook" },
  automations: { one: "automation", field: "name", summary: "what", summaryLabel: "What it does (one line)" },
  "ai-edge": { one: "AI in Marketing page", field: "title", summary: "line", summaryLabel: "One line" },
  templates: { one: "template", field: "name", summary: "what", summaryLabel: "What it does (one line)" },
};

const fresh = (kind: Kind): Item => {
  switch (kind) {
    case "blog":
      return { title: "", tag: BLOG_TAGS[1], hook: "", date: today(), cover: { shape: "dots" }, featured: false, takeaways: ["", "", ""], body: [], doc: emptyDoc() };
    case "automations":
      return { name: "", what: "", tools: [], date: today(), cover: { shape: "dots" }, body: [], doc: emptyDoc() };
    case "ai-edge":
      return { title: "", tag: AI_TAGS[0], line: "", tools: [], date: today(), cover: { shape: "dots" }, body: [], doc: emptyDoc() };
    case "templates":
      return { name: "", what: "", price: null, priceTbd: false, formats: [], cover: { shape: "grid" }, previews: [], inside: [], whoFor: [], files: [], docAbove: emptyDoc(), docBelow: emptyDoc() };
  }
};

const isEmptyDoc = (d?: Doc) => !d || !d.content.some((n) => n.type !== "paragraph" || (n.content?.length ?? 0) > 0);

/** What is sent to the server: empty template texts are left out. */
function payload(kind: Kind, d: Item): Item {
  if (kind !== "templates") return d;
  const out = { ...d };
  if (isEmptyDoc(out.docAbove)) delete out.docAbove;
  if (isEmptyDoc(out.docBelow)) delete out.docBelow;
  return out;
}

const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const clock = (iso: string | number) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
const when = (iso: string) => `${new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${clock(iso)}`;

type Save = { state: "idle" | "saving" | "saved" | "offline" | "error" | "waiting"; at?: number; message?: string };
type Issue = { text: string; level: "stop" | "warn" };
type Version = { id: string; name: string | null; reason: string; created_at: string; created_by: string | null };

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[150] flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full rounded-[14px] border border-indigo/12 bg-offwhite p-5 sm:p-6 ${wide ? "max-w-[1400px]" : "max-w-xl"}`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[1.125rem] font-extrabold">{title}</h2>
          <button type="button" className="adm-btn adm-btn-quiet !w-10 !p-0" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Preview({ url }: { url: string }) {
  const [device, setDevice] = useState<"phone" | "desktop">("desktop");
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / 1280)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {(["desktop", "phone"] as const).map((d) => (
          <button key={d} type="button" className="adm-chip" aria-pressed={device === d} onClick={() => setDevice(d)}>
            {d === "desktop" ? "Computer" : "Phone"}
          </button>
        ))}
        <a href={url} target="_blank" rel="noopener" className="adm-btn adm-btn-quiet ml-auto !min-h-9">
          Open in a new tab
        </a>
      </div>
      <div ref={box} className="w-full overflow-hidden rounded-[12px] border border-indigo/12 bg-white">
        {device === "phone" ? (
          <div className="mx-auto my-4 w-[390px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-indigo">
            <iframe src={url} title="Preview on a phone" className="block h-[780px] w-full" />
          </div>
        ) : (
          <div style={{ height: 820 * scale }}>
            <iframe src={url} title="Preview on a computer" className="block origin-top-left border-0" style={{ width: 1280, height: 820, transform: `scale(${scale})` }} />
          </div>
        )}
      </div>
    </div>
  );
}

export function ArticleEditor({ kind, slug: initial, from, onClose, onSaved }: { kind: Kind; slug: string | null; from?: string | null; onClose: () => void; onSaved: () => void }) {
  const { call, send } = useAdminApi();
  const meta = META[kind];
  const [loading, setLoading] = useState(Boolean(initial || from));
  const [data, setData] = useState<Item>(() => fresh(kind));
  const [slug, setSlug] = useState(initial ?? "");
  const [original, setOriginal] = useState<string | null>(initial);
  const [touched, setTouched] = useState(Boolean(initial));
  const [lockSlug, setLockSlug] = useState(Boolean(initial));
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [publishAt, setPublishAt] = useState("");
  const [changes, setChanges] = useState(false);
  const [save, setSave] = useState<Save>({ state: "idle" });
  const [settings, setSettings] = useState(true);
  const [focus, setFocus] = useState(false);
  const [converted, setConverted] = useState(false);
  const [recover, setRecover] = useState<{ data: Item; slug: string; at: number } | null>(null);
  const [checks, setChecks] = useState<{ issues: Issue[]; checking: boolean } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [share, setShare] = useState<string | null>(null);
  const [history, setHistory] = useState<Version[] | null>(null);
  const [vName, setVName] = useState("");
  const [busyPublish, setBusyPublish] = useState(false);
  const [more, setMore] = useState(false);
  const [tick, setTick] = useState(0);
  const [editorKey, setEditorKey] = useState(0);
  /** Write: typing and pasting. Arrange: moving things around (not for template pages). */
  const [view, setView] = useState<"write" | "arrange">("write");

  const dataRef = useRef(data);
  dataRef.current = data;
  const rev = useRef(0);
  const savedRev = useRef(0);
  const saving = useRef(false);
  const editors = useRef<(WritingHandle | null)[]>([]);
  const loaded = useRef(false);

  const title: string = data[meta.field] || "";
  const effectiveSlug = slug || slugify(title);
  const backupKey = `mb-edit:${kind}:${original ?? initial ?? "new"}`;
  const isLive = status === "published";
  const scheduled = isLive && publishAt && new Date(publishAt) > new Date();
  const livePath = original ? `${KIND_PATH[kind]}/${original}` : null;

  // Lock the page behind the editor.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Load.
  useEffect(() => {
    const target = initial || from;
    if (!target || loaded.current) return;
    loaded.current = true;
    call(`/api/admin/content?kind=${kind}&slug=${encodeURIComponent(target)}`)
      .then((d) => {
        let next: Item = { ...fresh(kind), ...d.data };
        if (kind !== "templates" && !d.data.doc) {
          // Older pages are moved into the editor the first time they are opened.
          next = { ...next, doc: blocksToDoc(d.data.body ?? []), body: [] };
          setConverted(true);
        }
        if (kind === "templates") next = { ...next, docAbove: next.docAbove ?? emptyDoc(), docBelow: next.docBelow ?? emptyDoc() };
        if (initial) {
          setStatus(d.status);
          setPublishAt(toLocal(d.publishAt));
          setChanges(Boolean(d.changes));
          if (d.savedAt) setSave({ state: "saved", at: Date.parse(d.savedAt) });
          try {
            const b = JSON.parse(localStorage.getItem(`mb-edit:${kind}:${initial}`) || "null");
            if (b && b.at > (d.savedAt ? Date.parse(d.savedAt) : 0) + 1000 && JSON.stringify(b.data) !== JSON.stringify(d.data)) setRecover(b);
          } catch {}
        } else {
          next = { ...next, [meta.field]: `${next[meta.field]} (copy)`, featured: false };
          setSlug("");
          setOriginal(null);
          setTouched(false);
          setLockSlug(false);
        }
        setData(next);
      })
      .catch((e) => {
        fail(e);
        onClose();
      })
      .finally(() => setLoading(false));
  }, [initial, from, kind, call, meta.field, onClose]);

  const set = useCallback((patch: Item) => {
    setData((d) => ({ ...d, ...patch }));
    rev.current++;
    setTick((t) => t + 1);
  }, []);

  /** Autosave. Waits for pasted pictures to finish copying. */
  const saveNow = useCallback(async (): Promise<boolean> => {
    const d = dataRef.current;
    const t = String(d[meta.field] || "").trim();
    const s = slug || slugify(t);
    if (!t || !s) {
      setSave({ state: "waiting", message: "Add a title to start saving." });
      return false;
    }
    if (editors.current.some((e) => (e?.busy() ?? 0) > 0)) {
      setSave({ state: "saving", message: "Copying pictures…" });
      await new Promise((r) => setTimeout(r, 1200));
      return saveNow();
    }
    if (saving.current) return false;
    saving.current = true;
    const at = rev.current;
    setSave({ state: "saving" });
    try {
      const out = await send<{ slug: string; status: "draft" | "published" }>("/api/admin/content", "POST", { action: "draft", kind, slug: s, originalSlug: original, data: payload(kind, d) });
      savedRev.current = at;
      setOriginal(out.slug);
      if (out.status === "published") setChanges(true);
      setSave({ state: "saved", at: Date.now() });
      try {
        localStorage.removeItem(`mb-edit:${kind}:${original ?? initial ?? "new"}`);
        localStorage.removeItem(`mb-edit:${kind}:new`);
      } catch {}
      return true;
    } catch (e) {
      const offline = e instanceof TypeError || (typeof navigator !== "undefined" && !navigator.onLine);
      setSave(offline ? { state: "offline" } : { state: "error", message: e instanceof Error ? e.message : "Couldn't save." });
      return false;
    } finally {
      saving.current = false;
    }
  }, [initial, kind, meta.field, original, send, slug]);

  // Keep a copy in this browser and save a few seconds after the last change.
  useEffect(() => {
    if (loading || rev.current === savedRev.current) return;
    const keep = setTimeout(() => {
      try {
        localStorage.setItem(backupKey, JSON.stringify({ data: dataRef.current, slug: effectiveSlug, at: Date.now() }));
      } catch {}
    }, 600);
    const t = setTimeout(() => void saveNow(), 2500);
    return () => {
      clearTimeout(keep);
      clearTimeout(t);
    };
  }, [tick, loading, saveNow, backupKey, effectiveSlug]);

  // Back online, or a retry every 20 seconds while offline.
  useEffect(() => {
    if (save.state !== "offline") return;
    const retry = () => void saveNow();
    window.addEventListener("online", retry);
    const t = setInterval(retry, 20_000);
    return () => {
      window.removeEventListener("online", retry);
      clearInterval(t);
    };
  }, [save.state, saveNow]);

  // Warn before leaving with something unsaved.
  useEffect(() => {
    const on = (e: BeforeUnloadEvent) => {
      if (rev.current !== savedRev.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", on);
    return () => window.removeEventListener("beforeunload", on);
  }, []);

  async function close() {
    if (rev.current !== savedRev.current) {
      const ok = await saveNow();
      if (!ok && !window.confirm("Some changes aren't saved yet (they are kept in this browser). Leave anyway?")) return;
    }
    onSaved();
    onClose();
  }

  // ── Before publishing ──────────────────────────────────────────────
  function quickChecks(): Issue[] {
    const d = dataRef.current;
    const out: Issue[] = [];
    if (!String(d[meta.field] || "").trim()) out.push({ level: "stop", text: `Add a ${meta.field === "name" ? "name" : "title"}.` });
    if (kind === "blog" && !String(d.hook || "").trim()) out.push({ level: "stop", text: "Add the one-line hook. It shows on cards and in search." });
    else if (!String(d[meta.summary] || "").trim()) out.push({ level: "warn", text: "No summary line. Cards and Google will have nothing under the title." });
    const card: Pic | undefined = d.cover?.image;
    if (!card) out.push({ level: "warn", text: `No ${kind === "templates" ? "template cover" : "card picture"}. Cards will show the section's colour and character instead.` });
    const pics: { p?: Pic; where: string }[] = [
      { p: card, where: kind === "templates" ? "Template cover" : "Card picture" },
      { p: d.top, where: "Top picture" },
      { p: d.share, where: "Share picture" },
      ...((d.previews || []) as Item[]).map((x, i) => ({ p: x.image as Pic | undefined, where: `Template preview ${i + 1}` })),
    ];
    for (const { p, where } of pics) if (p?.src && !p.alt?.trim()) out.push({ level: "warn", text: `${where}: alt text missing.` });
    const docs = [d.doc, d.docAbove, d.docBelow].filter(Boolean) as Doc[];
    const inText = docs.flatMap((x) => docPictures(x));
    const noAlt = inText.filter((p) => p.src && !p.alt.trim()).length;
    const missing = inText.filter((p) => !p.src).length;
    if (noAlt) out.push({ level: "warn", text: `${noAlt} picture${noAlt === 1 ? "" : "s"} in the text ${noAlt === 1 ? "has" : "have"} no alt text. Click a picture, then "Change, alt text, caption".` });
    if (missing) out.push({ level: "warn", text: `${missing} picture${missing === 1 ? " is" : "s are"} missing in the text (a paste that didn't copy). Upload ${missing === 1 ? "it" : "them"} again or remove the box.` });
    // Sticker warnings (they inform; they never stop publishing).
    for (const x of docs) {
      const top = x.content;
      const at = top.map((n, i) => (n.type === "sticker" ? i : -1)).filter((i) => i >= 0);
      if (at.length > 4) out.push({ level: "warn", text: `${at.length} stickers in one text. Four is plenty.` });
      const wordsBetween = (a: number, b: number) => top.slice(a + 1, b).reduce((n, node) => n + JSON.stringify(node).split(/"text":"/).slice(1).join(" ").split(/\s+/).length, 0);
      if (at.some((p, k) => k > 0 && wordsBetween(at[k - 1], p) < 120)) out.push({ level: "warn", text: "Two stickers are close together: more than one in the same screen." });
      if (at.some((p) => [top[p - 1], top[p + 1]].some((n) => n && (/₹|refund|price|safety|warning/i.test(JSON.stringify(n)) || (n.type === "callout" && n.attrs?.variant === "warning")))))
        out.push({ level: "warn", text: "A sticker sits next to a price, refund or safety note. Move it so the note stays serious." });
      if (top.some((n) => (n.attrs?.lay as { ts?: string } | undefined)?.ts === "s")) out.push({ level: "warn", text: "Some words are set to Small: they may be too small to read on a phone." });
      if (isArranged(x)) {
        const n = readingCheck(x).filter((c) => !c.ok).length;
        if (n) out.push({ level: "warn", text: `The reading check lists ${n} thing${n === 1 ? "" : "s"} that could read better. See Arrange, Reading check.` });
      }
    }
    if (kind === "templates" && d.price !== null && !(d.files || []).some((f: Item) => f.key)) out.push({ level: "warn", text: "No file for buyers yet. Upload one in Settings, Files buyers get." });
    return out;
  }

  async function startPublish() {
    const issues = quickChecks();
    setChecks({ issues, checking: true });
    const d = dataRef.current;
    const links = ([d.doc, d.docAbove, d.docBelow].filter(Boolean) as Doc[]).flatMap((x) => docLinks(x)).map((l) => l.href);
    if (!links.length) return setChecks({ issues, checking: false });
    try {
      const r = await send<{ results: { href: string; ok: boolean; why?: string }[] }>("/api/admin/links", "POST", { links });
      const broken = r.results.filter((x) => !x.ok);
      setChecks({ issues: [...issues, ...broken.map((b) => ({ level: "warn" as const, text: `Link doesn't open: ${b.href.slice(0, 80)}. ${b.why ?? ""}` }))], checking: false });
    } catch {
      setChecks({ issues: [...issues, { level: "warn", text: "Couldn't check the links this time." }], checking: false });
    }
  }

  async function publish(nextStatus: "published" | "draft") {
    setBusyPublish(true);
    try {
      while (editors.current.some((e) => (e?.busy() ?? 0) > 0)) await new Promise((r) => setTimeout(r, 800));
      const at = rev.current;
      const out = await send<{ slug: string }>("/api/admin/content", "POST", {
        kind,
        slug: effectiveSlug,
        originalSlug: original,
        status: nextStatus,
        publishAt: nextStatus === "published" && publishAt ? new Date(publishAt).toISOString() : null,
        data: payload(kind, dataRef.current),
      });
      savedRev.current = at;
      setOriginal(out.slug);
      setSlug(out.slug);
      setLockSlug(true);
      setTouched(true);
      setStatus(nextStatus);
      setChanges(false);
      setSave({ state: "saved", at: Date.now() });
      setChecks(null);
      try {
        localStorage.removeItem(backupKey);
      } catch {}
      toast(nextStatus === "published" ? (publishAt && new Date(publishAt) > new Date() ? "Scheduled. It goes live at the time you set." : "Published. It's live on the site.") : "Unpublished. Visitors can't see it now.");
      onSaved();
    } catch (e) {
      fail(e);
    } finally {
      setBusyPublish(false);
    }
  }

  async function discard() {
    if (!original || !window.confirm("Throw away the changes that aren't on the live page yet? The live page stays as it is.")) return;
    try {
      await send("/api/admin/content", "POST", { action: "discard", kind, slug: original });
      const d = await call(`/api/admin/content?kind=${kind}&slug=${encodeURIComponent(original)}`);
      setData({ ...fresh(kind), ...d.data, ...(kind !== "templates" && !d.data.doc ? { doc: blocksToDoc(d.data.body ?? []), body: [] } : {}) });
      setChanges(false);
      savedRev.current = rev.current;
      toast("Changes thrown away.");
    } catch (e) {
      fail(e);
    }
  }

  async function token(renew = false) {
    if (rev.current !== savedRev.current || !original) {
      if (!(await saveNow())) throw new Error("Save first: add a title.");
    }
    const s = original ?? effectiveSlug;
    const r = await send<{ token: string }>("/api/admin/content", "POST", { action: "preview", kind, slug: s, renew });
    return `${window.location.origin}/preview/${r.token}`;
  }

  async function openHistory() {
    if (!original) return toast("The history starts after the first save.");
    try {
      const r = await call<{ versions: Version[] }>(`/api/admin/content?kind=${kind}&slug=${encodeURIComponent(original)}&versions=1`);
      setHistory(r.versions);
    } catch (e) {
      fail(e);
    }
  }

  async function restore(v: Version) {
    if (!window.confirm(`Restore the version from ${when(v.created_at)}? What you have now is kept in the history first.`)) return;
    try {
      await saveNow();
      await send("/api/admin/content", "POST", { action: "name", kind, slug: original, name: "Before restoring an older version" });
      const r = await call<{ data: Item }>(`/api/admin/content?kind=${kind}&version=${v.id}`);
      const next: Item = { ...fresh(kind), ...r.data };
      if (kind !== "templates" && !next.doc) Object.assign(next, { doc: blocksToDoc(next.body ?? []), body: [] });
      if (kind === "templates") Object.assign(next, { docAbove: next.docAbove ?? emptyDoc(), docBelow: next.docBelow ?? emptyDoc() });
      setData(next);
      rev.current++;
      setTick((t) => t + 1);
      setHistory(null);
      setEditorKey((k) => k + 1);
      toast("Restored. It saves in a moment.");
    } catch (e) {
      fail(e);
    }
  }

  const saveLabel = useMemo(() => {
    switch (save.state) {
      case "saving":
        return save.message ?? "Saving…";
      case "saved":
        return `Saved ${save.at ? clock(save.at) : ""}`;
      case "offline":
        return "Offline. Kept in this browser; saves when you're back.";
      case "error":
        return `Not saved: ${save.message}`;
      case "waiting":
        return save.message ?? "";
      default:
        return "";
    }
  }, [save]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-[80] grid place-items-center bg-offwhite">
        <p className="text-indigo/65">Loading…</p>
      </div>
    );
  }

  const publishLabel = isLive ? (changes || rev.current !== savedRev.current ? "Update the live page" : "Live") : publishAt ? "Schedule" : "Publish";
  const docEditor = (key: "doc" | "docAbove" | "docBelow", i: number, label: string, compact = false, placeholder?: string) => (
    <WritingEditor
      key={`${key}-${editorKey}`}
      ref={(h) => {
        editors.current[i] = h;
      }}
      value={(data[key] as Doc) ?? emptyDoc()}
      onChange={(doc) => set({ [key]: doc })}
      focusMode={focus}
      onFocusMode={i === 0 ? setFocus : undefined}
      label={label}
      compact={compact}
      placeholder={placeholder}
    />
  );

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#eeebe4]">
      {focus ? null : (
        <header className="flex min-h-14 flex-wrap items-center gap-2 border-b border-indigo/12 bg-white px-3 py-2 sm:px-4">
          <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={close}>
            ← Back
          </button>
          <span className="text-sm font-extrabold capitalize">{original ? meta.one : `New ${meta.one}`}</span>
          <span className={`adm-pill ${isLive ? (scheduled ? "bg-paleyellow" : "bg-mint") : "bg-indigo/[0.07]"}`}>{isLive ? (scheduled ? "Scheduled" : "Live") : "Draft"}</span>
          {isLive && changes ? <span className="adm-pill bg-pink">Changes not live yet</span> : null}
          {kind !== "templates" ? (
            <div role="group" aria-label="View" className="ml-2 hidden overflow-hidden rounded-[10px] border border-indigo/15 lg:inline-flex">
              {(["write", "arrange"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  className={`min-h-9 px-4 text-sm font-semibold ${view === v ? "bg-lilac" : "bg-white hover:bg-offwhite"}`}
                  onClick={() => {
                    if (v === view) return;
                    if (v === "arrange") {
                      const d = editors.current[0]?.doc();
                      if (d) set({ doc: d });
                      setFocus(false);
                    } else setEditorKey((k) => k + 1);
                    setView(v);
                  }}
                >
                  {v === "write" ? "Write" : "Arrange"}
                </button>
              ))}
            </div>
          ) : null}
          <span className={`text-sm ${save.state === "error" || save.state === "offline" ? "font-bold text-[#b3320b]" : "text-indigo/65"}`} role="status" aria-live="polite">
            {saveLabel}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={openHistory}>
              History
            </button>
            <button
              type="button"
              className="adm-btn adm-btn-quiet !min-h-9"
              onClick={() =>
                token()
                  .then((u) => setPreview(`${u}?v=${Date.now()}`))
                  .catch(fail)
              }
            >
              Preview
            </button>
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => token().then(setShare).catch(fail)}>
              Share draft
            </button>
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9" aria-pressed={settings} onClick={() => setSettings((v) => !v)}>
              Settings
            </button>
            <button type="button" className="adm-btn !min-h-9" disabled={busyPublish || (isLive && !changes && rev.current === savedRev.current)} onClick={startPublish}>
              {busyPublish ? "Publishing…" : publishLabel}
            </button>
            <div className="relative">
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !w-9 !p-0" aria-label="More" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                ⋯
              </button>
              {more ? (
                <div className="ed-menu absolute right-0 top-full z-40 mt-1 w-[240px]" onMouseLeave={() => setMore(false)}>
                  {livePath && isLive ? (
                    <a className="ed-menuitem" href={livePath} target="_blank" rel="noopener">
                      View the live page
                    </a>
                  ) : null}
                  {isLive && changes ? (
                    <button type="button" className="ed-menuitem" onClick={() => (setMore(false), discard())}>
                      Throw away changes
                    </button>
                  ) : null}
                  {isLive ? (
                    <button type="button" className="ed-menuitem" onClick={() => (setMore(false), window.confirm("Take this page off the site? It stays here as a draft.") && publish("draft"))}>
                      Unpublish
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </header>
      )}

      <div className="flex min-h-0 flex-1">
        {view === "arrange" && kind !== "templates" ? (
          <ArrangeView
            value={(data.doc as Doc) ?? emptyDoc()}
            onChange={(doc) => set({ doc })}
            onWrite={() => {
              setEditorKey((k) => k + 1);
              setView("write");
            }}
          />
        ) : (
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[760px] px-2 pb-28 pt-4 sm:px-4 sm:pt-6">
            {recover ? (
              <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-[12px] border border-[#b3320b] bg-white p-3 text-sm">
                <span className="font-semibold">This browser has changes from {when(new Date(recover.at).toISOString())} that weren&apos;t saved.</span>
                <button
                  type="button"
                  className="adm-btn !min-h-9"
                  onClick={() => {
                    setData({ ...fresh(kind), ...recover.data });
                    setEditorKey((k) => k + 1);
                    rev.current++;
                    setTick((t) => t + 1);
                    setRecover(null);
                  }}
                >
                  Bring them back
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-quiet !min-h-9"
                  onClick={() => {
                    localStorage.removeItem(backupKey);
                    setRecover(null);
                  }}
                >
                  Throw them away
                </button>
              </div>
            ) : null}
            {converted ? (
              <p className="mb-4 rounded-[12px] bg-paleyellow p-3 text-sm font-semibold">
                This page was made before the new editor, so it has been moved across. Check it with Preview before you update the live page. Nothing changes on the site until then.
              </p>
            ) : null}
            {isLive && changes && !converted ? (
              <p className="mb-4 rounded-[12px] bg-pink/50 p-3 text-sm font-semibold">Visitors still see the published version. Click &quot;Update the live page&quot; when you&apos;re ready.</p>
            ) : null}

            <div className="ed-paper">
              <textarea
                className="ed-title"
                rows={1}
                value={title}
                placeholder={meta.field === "name" ? "Name" : "Title"}
                aria-label={meta.field === "name" ? "Name" : "Title"}
                maxLength={200}
                onChange={(e) => {
                  set({ [meta.field]: e.target.value.replace(/\n/g, " ") });
                  if (!touched) setSlug(slugify(e.target.value));
                }}
                onInput={(e) => {
                  const t = e.currentTarget;
                  t.style.height = "auto";
                  t.style.height = `${t.scrollHeight}px`;
                }}
              />
              {kind === "templates" ? (
                <>
                  <p className="ed-section-label">Text above the template</p>
                  {docEditor("docAbove", 0, "Text above the template", true, "Optional. Write or paste what comes before the template.")}
                  <div className="my-6 rounded-[14px] border-2 border-dashed border-indigo/20 p-5 text-center text-sm font-semibold text-indigo/65">
                    The template: cover, pictures, what&apos;s inside, who it&apos;s for and the buy box. Change them in Settings.
                  </div>
                  <p className="ed-section-label">Text below the template</p>
                  {docEditor("docBelow", 1, "Text below the template", true, "Optional. Questions, how to use it, rules…")}
                </>
              ) : (
                docEditor("doc", 0, "Page text")
              )}
            </div>
          </div>
        </main>
        )}

        {settings && !focus && view === "write" ? (
          <aside aria-label="Settings" className="fixed inset-x-0 bottom-0 top-14 z-30 w-full overflow-y-auto border-l border-indigo/12 bg-white p-5 sm:static sm:w-[360px] sm:shrink-0">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[1.05rem] font-extrabold">Settings</h2>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !w-9 !p-0" onClick={() => setSettings(false)} aria-label="Close settings">
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="grid gap-5">
              <Field label="Web address" hint={`marketersbuffet.com${KIND_PATH[kind]}/${effectiveSlug || "…"}${isLive && original && effectiveSlug !== original ? ". The new address is used when you update the live page." : ""}`}>
                <div className="flex gap-2">
                  <TextInput
                    value={effectiveSlug}
                    max={90}
                    disabled={lockSlug}
                    onChange={(v) => {
                      setTouched(true);
                      setSlug(slugify(v));
                      rev.current++;
                      setTick((t) => t + 1);
                    }}
                  />
                  {lockSlug ? (
                    <button type="button" className="adm-btn adm-btn-quiet shrink-0" onClick={() => window.confirm("Changing the address breaks old links and saved bookmarks to this page. Continue?") && setLockSlug(false)}>
                      Change
                    </button>
                  ) : null}
                </div>
              </Field>

              <Field label={meta.summaryLabel} hint="Shows on cards, in search and in share previews.">
                <TextArea value={data[meta.summary] || ""} rows={2} max={300} onChange={(v) => set({ [meta.summary]: v.replace(/\n/g, " ") })} />
              </Field>

              {kind === "blog" ? (
                <Field label="Category">
                  <Select value={data.tag} onChange={(tag) => set({ tag })} options={BLOG_TAGS.map((t) => ({ value: t, label: t }))} />
                </Field>
              ) : null}
              {kind === "ai-edge" ? (
                <Field label="Category">
                  <Select value={data.tag} onChange={(tag) => set({ tag })} options={AI_TAGS.map((t) => ({ value: t, label: t }))} />
                </Field>
              ) : null}
              {kind === "automations" || kind === "ai-edge" ? (
                <Field label="Tools" group>
                  <Chips options={TOOL_OPTIONS} value={data.tools || []} onChange={(tools) => set({ tools })} />
                </Field>
              ) : null}
              {kind === "templates" ? (
                <>
                  <Field label="Formats" group>
                    <Chips options={FORMATS} value={data.formats || []} onChange={(formats) => set({ formats })} />
                  </Field>
                  <Toggle checked={data.price === null || data.price === undefined} onChange={(free) => set({ price: free ? null : 199, priceTbd: false })} label="Free" hint="Free templates ask for an email before the download." />
                  {data.price !== null && data.price !== undefined ? (
                    <>
                      <Field label="Price in rupees (₹)">
                        <TextInput type="number" min={1} max={100000} value={String(data.price)} onChange={(v) => set({ price: v === "" ? 0 : Number(v) })} />
                      </Field>
                      <Toggle checked={Boolean(data.priceTbd)} onChange={(priceTbd) => set({ priceTbd })} label="Price not confirmed yet" hint="A reminder for you. Visitors don't see it." />
                    </>
                  ) : null}
                </>
              ) : null}
              <Toggle checked={Boolean(data.noRules)} onChange={(noRules) => set({ noRules: noRules || undefined })} label="No sticker rules here" hint="Stickers placed by rules (Dashboard, Stickers) skip this page. Stickers you place yourself still show." />
              <Field label="Tags (comma between them)" hint="Help search find this page.">
                <TextInput value={(data.tags || []).join(", ")} max={400} onChange={(v) => set({ tags: v.split(",").map((t: string) => t.trimStart()).slice(0, 12) })} placeholder="meta ads, reporting" />
              </Field>

              <PictureField slot={kind === "templates" ? "templateCover" : "card"} value={data.cover?.image} title={title} onChange={(image) => set({ cover: { ...(data.cover || { shape: "dots" }), image } })} hint="Without one, cards show the section's colour, pattern and character." />
              {kind !== "templates" ? <PictureField slot="top" value={data.top} title={title} onChange={(top) => set({ top })} hint="Optional. Shown at the top of the page." /> : null}
              {kind === "templates" ? (
                <div className="grid gap-3">
                  <p className="text-sm font-extrabold">Pictures from inside (3 to 6)</p>
                  {(data.previews || []).map((p: Item, n: number) => (
                    <div key={n} className="grid gap-1">
                      <PictureField slot="templatePreview" value={p.image} title={title} onChange={(image) => set({ previews: data.previews.map((x: Item, k: number) => (k === n ? { ...x, image } : x)) })} />
                      <button type="button" className="justify-self-start text-sm font-semibold underline" onClick={() => set({ previews: data.previews.filter((_: Item, k: number) => k !== n) })}>
                        Remove picture {n + 1}
                      </button>
                    </div>
                  ))}
                  {(data.previews || []).length < 6 ? (
                    <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ previews: [...(data.previews || []), { shape: "grid" }] })}>
                      + Add a picture
                    </button>
                  ) : null}
                </div>
              ) : null}
              <PictureField slot="share" value={data.share} title={title} onChange={(share) => set({ share })} hint="Optional. Without one, a picture is made from the title and the section's character." />

              {kind === "blog" ? (
                <>
                  <div className="grid gap-2">
                    <p className="text-sm font-extrabold">Key takeaways (top of the post)</p>
                    {[0, 1, 2].map((n) => (
                      <TextInput key={n} value={data.takeaways?.[n] || ""} max={300} placeholder={`Point ${n + 1}`} onChange={(v) => set({ takeaways: [0, 1, 2].map((k) => (k === n ? v : data.takeaways?.[k] || "")) })} />
                    ))}
                  </div>
                  <Toggle checked={Boolean(data.featured)} onChange={(featured) => set({ featured })} label="Featured post" hint="Shown large at the top of the blog page." />
                </>
              ) : null}

              {kind === "templates" ? (
                <>
                  <Field label="What's inside (one per line)">
                    <TextArea value={(data.inside || []).join("\n")} rows={5} onChange={(v) => set({ inside: v.split("\n") })} />
                  </Field>
                  <Field label="Who it's for (one per line)">
                    <TextArea value={(data.whoFor || []).join("\n")} rows={4} onChange={(v) => set({ whoFor: v.split("\n") })} />
                  </Field>
                  <Field label="Who should skip it (one per line)">
                    <TextArea value={(data.skip || []).join("\n")} rows={3} onChange={(v) => set({ skip: v.split("\n") })} />
                  </Field>
                  <Field label="How to use it: 3 to 5 steps (one per line)">
                    <TextArea value={(data.steps || []).join("\n")} rows={4} onChange={(v) => set({ steps: v.split("\n") })} />
                  </Field>
                  <Field label="How-to video (optional)" hint="A YouTube link or a link to a video file.">
                    <TextInput value={data.video || ""} max={300} onChange={(video) => set({ video })} placeholder="https://youtu.be/…" />
                  </Field>
                  <Field label="What you need (one per line)" hint="Leave empty to work it out from the formats, for example 'A free Notion account'.">
                    <TextArea value={(data.needs || []).join("\n")} rows={2} onChange={(v) => set({ needs: v.split("\n") })} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Type">
                      <Select value={data.type || ""} onChange={(type) => set({ type: type || undefined })} options={[{ value: "", label: "None" }, ...TEMPLATE_TYPES.map((t) => ({ value: t, label: t }))]} />
                    </Field>
                    <Field label="Size">
                      <TextInput value={data.pages || ""} max={40} onChange={(pages) => set({ pages })} placeholder="12 pages" />
                    </Field>
                    <Field label="Version" hint="A new number emails everyone who has it.">
                      <TextInput value={data.version || ""} max={20} onChange={(version) => set({ version })} placeholder="1.0" />
                    </Field>
                    <Field label="Last updated">
                      <TextInput type="date" value={data.updated || ""} onChange={(updated) => set({ updated })} />
                    </Field>
                  </div>
                  <div className="grid gap-2">
                    <p className="text-sm font-extrabold">Version history</p>
                    {(data.changes || []).map((c: Item, n: number) => (
                      <div key={n} className="grid grid-cols-[1fr_80px] gap-2 rounded-[10px] border border-indigo/12 p-2">
                        <TextInput type="date" value={c.date || ""} onChange={(date) => set({ changes: data.changes.map((x: Item, k: number) => (k === n ? { ...x, date } : x)) })} />
                        <TextInput value={c.version || ""} max={20} placeholder="1.1" onChange={(version) => set({ changes: data.changes.map((x: Item, k: number) => (k === n ? { ...x, version } : x)) })} />
                        <div className="col-span-2 flex gap-2">
                          <TextInput value={c.note || ""} max={300} placeholder="What changed" onChange={(note) => set({ changes: data.changes.map((x: Item, k: number) => (k === n ? { ...x, note } : x)) })} />
                          <button type="button" className="adm-btn adm-btn-quiet shrink-0" onClick={() => set({ changes: data.changes.filter((_: Item, k: number) => k !== n) })} aria-label="Remove">
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                    <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ changes: [{ date: today(), version: data.version || "", note: "" }, ...(data.changes || [])] })}>
                      + Add a change
                    </button>
                  </div>
                  {data.price !== null && data.price !== undefined ? (
                    <div className="grid gap-2">
                      <p className="text-sm font-extrabold">Free sample (optional)</p>
                      <p className="text-xs text-indigo/65">A few pages anyone can download before buying. Anyone with the link can open it, so never upload the full file here.</p>
                      <label className="adm-btn adm-btn-quiet cursor-pointer justify-self-start">
                        Upload a sample (PDF)
                        <input
                          type="file"
                          accept=".pdf,.zip,.docx,.xlsx,.pptx"
                          className="sr-only"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const out = await send<{ uploadUrl: string; url: string }>("/api/admin/upload", "POST", { target: "download", name: f.name, type: f.type || "application/pdf", size: f.size });
                              const put = await fetch(out.uploadUrl, { method: "PUT", headers: { "content-type": f.type || "application/pdf" }, body: f });
                              if (!put.ok) throw new Error("The upload didn't finish. Try again.");
                              set({ sample: { label: data.sample?.label || "Download a sample", url: out.url } });
                              toast("Sample uploaded.");
                            } catch (x) {
                              fail(x);
                            }
                          }}
                        />
                      </label>
                      <TextInput value={data.sample?.label || ""} max={80} placeholder="Download a sample" onChange={(label) => set({ sample: { ...(data.sample || {}), label } })} />
                      <TextInput value={data.sample?.url || ""} max={500} placeholder="https://…" onChange={(url) => set({ sample: url ? { ...(data.sample || {}), url } : undefined })} />
                    </div>
                  ) : null}
                  <Toggle checked={Boolean(data.featured)} onChange={(featured) => set({ featured })} label="Featured template" hint="Shown wide at the top of the Templates page." />
                  <div className="grid gap-3">
                    <p className="text-sm font-extrabold">Files buyers get</p>
                    {(data.files || []).map((f: Item, n: number) => (
                      <FileRow key={n} slug={effectiveSlug} file={f} onChange={(v) => set({ files: data.files.map((x: Item, k: number) => (k === n ? v : x)) })} onRemove={() => set({ files: data.files.filter((_: Item, k: number) => k !== n) })} />
                    ))}
                    {(data.files || []).length < 8 ? (
                      <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ files: [...(data.files || []), { label: "", key: "" }] })}>
                        + Add file
                      </button>
                    ) : null}
                  </div>
                </>
              ) : null}

              <div className="grid gap-3 rounded-[12px] bg-offwhite p-3">
                <p className="text-sm font-extrabold">Google</p>
                <Field label={`Google title (${(data.seoTitle || "").length}/60)`} hint="Leave empty to use the title.">
                  <TextInput value={data.seoTitle || ""} max={120} onChange={(seoTitle) => set({ seoTitle })} />
                </Field>
                <Field label={`Google description (${(data.seoDescription || "").length}/155)`} hint="Leave empty to use the summary line.">
                  <TextArea value={data.seoDescription || ""} rows={3} max={300} onChange={(seoDescription) => set({ seoDescription })} />
                </Field>
                <div className="rounded-[10px] bg-white p-3 text-sm">
                  <p className="truncate text-[#1a0dab]">{data.seoTitle || title || "Title"} | Marketers Buffet</p>
                  <p className="text-xs text-[#006621]">marketersbuffet.com{KIND_PATH[kind]}/{effectiveSlug}</p>
                  <p className="line-clamp-2 text-xs text-indigo/75">{data.seoDescription || data[meta.summary] || "No description yet."}</p>
                </div>
              </div>

              <div className="grid gap-3">
                <p className="text-sm font-extrabold">Publishing</p>
                {kind !== "templates" ? (
                  <Field label="Date shown on the page">
                    <TextInput type="date" value={data.date || today()} onChange={(date) => set({ date })} />
                  </Field>
                ) : null}
                <Field label="Go live at (optional)" hint="Pick a future time, then Schedule. It appears within 5 minutes of that time.">
                  <TextInput
                    type="datetime-local"
                    value={publishAt}
                    onChange={(v) => {
                      setPublishAt(v);
                      if (isLive) setChanges(true);
                    }}
                  />
                </Field>
              </div>
            </div>
          </aside>
        ) : null}
      </div>

      {focus ? (
        <button type="button" className="adm-btn fixed bottom-5 right-5 z-[90] shadow-lg" onClick={() => setFocus(false)}>
          Exit focus · {saveLabel || "Saved"}
        </button>
      ) : null}

      {checks ? (
        <Modal title={isLive ? "Before updating the live page" : "Before publishing"} onClose={() => setChecks(null)}>
          {checks.issues.length === 0 && !checks.checking ? <p className="font-semibold">All good: pictures, alt text, summary and links.</p> : null}
          <ul className="grid gap-2">
            {checks.issues.map((i, n) => (
              <li key={n} className={`flex gap-2 rounded-[10px] p-3 text-sm font-semibold ${i.level === "stop" ? "bg-[#ff6a3d]/15 text-[#b3320b]" : "bg-white"}`}>
                <span aria-hidden>{i.level === "stop" ? "✕" : "!"}</span>
                {i.text}
              </li>
            ))}
          </ul>
          {checks.checking ? <p className="mt-3 text-sm text-indigo/65">Checking the links…</p> : null}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="adm-btn" disabled={checks.checking || busyPublish || checks.issues.some((i) => i.level === "stop")} onClick={() => publish("published")}>
              {busyPublish ? "Publishing…" : checks.issues.length ? (scheduled || publishAt ? "Schedule anyway" : "Publish anyway") : publishAt && new Date(publishAt) > new Date() ? "Schedule" : isLive ? "Update the live page" : "Publish"}
            </button>
            <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setChecks(null)}>
              Go back and fix
            </button>
          </div>
        </Modal>
      ) : null}

      {preview ? (
        <Modal title="Preview" onClose={() => setPreview(null)} wide>
          <Preview url={preview} />
        </Modal>
      ) : null}

      {share ? (
        <Modal title="Share this draft" onClose={() => setShare(null)}>
          <p className="text-sm">Anyone with this link can read the draft (it isn&apos;t in Google). It shows your latest saved changes.</p>
          <div className="mt-3 flex gap-2">
            <input className="adm-field" readOnly value={share} onFocus={(e) => e.currentTarget.select()} aria-label="Private link" />
            <button
              type="button"
              className="adm-btn shrink-0"
              onClick={() => {
                navigator.clipboard.writeText(share).then(() => toast("Link copied."), () => toast("Select the link and copy it."));
              }}
            >
              Copy
            </button>
          </div>
          <button
            type="button"
            className="mt-4 text-sm font-semibold underline"
            onClick={() => window.confirm("Make a new link? The old link stops working.") && token(true).then(setShare).catch(fail)}
          >
            Make a new link (switches the old one off)
          </button>
        </Modal>
      ) : null}

      {history ? (
        <Modal title="Version history (90 days)" onClose={() => setHistory(null)}>
          <form
            className="mb-4 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await saveNow();
                await send("/api/admin/content", "POST", { action: "name", kind, slug: original, name: vName });
                setVName("");
                toast("Version named.");
                openHistory();
              } catch (x) {
                fail(x);
              }
            }}
          >
            <input className="adm-field" value={vName} maxLength={80} onChange={(e) => setVName(e.target.value)} placeholder="Name what you have now, for example 'Sent to Priya'" aria-label="Version name" />
            <button type="submit" className="adm-btn shrink-0" disabled={!vName.trim()}>
              Save name
            </button>
          </form>
          {history.length === 0 ? <p className="text-sm text-indigo/65">No versions yet.</p> : null}
          <ul className="grid max-h-[55vh] gap-2 overflow-y-auto">
            {history.map((v) => (
              <li key={v.id} className="flex items-center gap-3 rounded-[10px] bg-white p-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{v.name || (v.reason === "publish" ? "Published" : v.reason === "restore" ? "Restored" : "Autosave")}</span>
                  <span className="block text-xs text-indigo/65">
                    {when(v.created_at)}
                    {v.created_by ? ` · ${v.created_by}` : ""}
                  </span>
                </span>
                <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => restore(v)}>
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      ) : null}
    </div>
  );
}
