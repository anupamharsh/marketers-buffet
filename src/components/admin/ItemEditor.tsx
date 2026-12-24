"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TOOLS } from "@/content/tools";
import { AI_TAGS, BLOG_TAGS, type Kind } from "@/content/types";
import { KIND_PATH } from "@/content";
import { GOALS, STAGES, STARTER_FIT, TOPICS } from "@/content/for-you";
import { Blocks } from "@/components/article/Blocks";
import { FaceArt } from "@/components/ui/FaceArt";
import { toast } from "@/components/ui/Toaster";
import { BlockEditor } from "./BlockEditor";
import { Chips, fail, Field, Panel, Select, slugify, TextArea, TextInput, Toggle, useAdminApi, type Item } from "./kit";
import { ImageField } from "./Media";

const TOOL_OPTIONS = Object.entries(TOOLS).map(([value, t]) => ({ value, label: t.label }));
const FORMATS = ["PDF", "Notion", "Docs", "Sheets", "Canva", "ZIP"].map((v) => ({ value: v, label: v }));
const today = () => new Date().toISOString().slice(0, 10);

const TITLES: Record<Kind, { one: string; field: "title" | "name" }> = {
  blog: { one: "post", field: "title" },
  automations: { one: "automation", field: "name" },
  "ai-edge": { one: "AI in marketing page", field: "title" },
  templates: { one: "template", field: "name" },
};

const fresh = (kind: Kind): Item => {
  switch (kind) {
    case "blog":
      return { title: "", tag: BLOG_TAGS[0], hook: "", date: today(), cover: { shape: "dots" }, featured: false, takeaways: ["", "", ""], body: [], seoDescription: "" };
    case "automations":
      return { name: "", what: "", tools: [], date: today(), cover: { shape: "dots" }, body: [] };
    case "ai-edge":
      return { title: "", tag: AI_TAGS[0], line: "", tools: [], date: today(), cover: { shape: "dots" }, body: [] };
    case "templates":
      return { name: "", what: "", price: null, priceTbd: false, formats: [], cover: { shape: "grid" }, previews: [], inside: [], whoFor: [], files: [] };
  }
};

/** ISO → value for <input type="datetime-local"> in the visitor's time zone */
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

function CoverField({ value, onChange, label = "Cover" }: { value: Item; onChange: (v: Item) => void; label?: string }) {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-xl border border-indigo/12 p-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="grid items-start gap-3 sm:grid-cols-[1fr_200px]">
        <div className="grid grid-cols-1 gap-3">
          <p className="text-sm text-indigo/65">Without an image, the card shows a character face on colour.</p>
          <ImageField label="Image (optional, replaces the face)" value={value.image ? { src: value.image.src, alt: value.image.alt } : {}} onChange={(v) => onChange({ ...value, image: v.src ? { src: v.src, alt: v.alt } : undefined })} />
        </div>
        <FaceArt seed={label} tone="lilac" image={value.image?.src ? { src: value.image.src, alt: value.image.alt || "" } : undefined} className="aspect-[16/10] rounded-xl" />
      </div>
    </div>
  );
}

function FileRow({ slug, file, onChange, onRemove }: { slug: string; file: Item; onChange: (f: Item) => void; onRemove: () => void }) {
  const { send } = useAdminApi();
  const [busy, setBusy] = useState(false);
  async function pick(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    try {
      const out = await send<{ uploadUrl: string; key: string }>("/api/admin/upload", "POST", { target: "file", name: f.name, type: f.type || "application/octet-stream", size: f.size, slug });
      const put = await fetch(out.uploadUrl, { method: "PUT", headers: { "content-type": f.type || "application/octet-stream" }, body: f });
      if (!put.ok) throw new Error("The upload didn't finish. Try again.");
      onChange({ ...file, key: out.key, label: file.label || f.name.replace(/\.[^.]+$/, "") });
      toast("File uploaded. Save the template to keep it.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid grid-cols-1 gap-3 rounded-xl border border-indigo/12 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label="Button label (what buyers see)">
        <TextInput value={file.label || ""} max={80} onChange={(label) => onChange({ ...file, label })} placeholder="Playbook (PDF)" />
      </Field>
      <div className="grid grid-cols-1 gap-1.5">
        <span className="text-sm font-medium">File</span>
        <label className={`adm-btn adm-btn-quiet cursor-pointer justify-self-start ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Uploading…" : file.key ? "Replace file" : "Upload file"}
          <input type="file" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <span className="truncate text-xs text-indigo/65">{file.key || "No file yet"}</span>
      </div>
      <button type="button" className="adm-btn adm-btn-quiet" onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}

export function ItemEditor({ kind, slug: initial, from, onClose, onSaved }: { kind: Kind; slug: string | null; from?: string | null; onClose: () => void; onSaved: () => void }) {
  const { call, send } = useAdminApi();
  const meta = TITLES[kind];
  const [loading, setLoading] = useState(Boolean(initial || from));
  const [data, setData] = useState<Item>(() => fresh(kind));
  const [slug, setSlug] = useState(initial ?? "");
  const [original, setOriginal] = useState<string | null>(initial);
  const [touched, setTouched] = useState(Boolean(initial));
  const [lockSlug, setLockSlug] = useState(Boolean(initial));
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [publishAt, setPublishAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const loaded = useRef(false);

  // Load an existing item (or the one being duplicated).
  useEffect(() => {
    const target = initial || from;
    if (!target || loaded.current) return;
    loaded.current = true;
    call(`/api/admin/content?kind=${kind}&slug=${encodeURIComponent(target)}`)
      .then((d) => {
        setData({ ...fresh(kind), ...d.data, fit: d.data?.fit ?? STARTER_FIT[`${kind}:${target}`] });
        if (initial) {
          setStatus(d.status);
          setPublishAt(toLocal(d.publishAt));
        } else {
          // Duplicate: a new draft with the same content.
          setData((x) => ({ ...x, [meta.field]: `${x[meta.field]} (copy)`, featured: false }));
          setSlug("");
          setStatus("draft");
        }
      })
      .catch((e) => {
        fail(e);
        onClose();
      })
      .finally(() => setLoading(false));
  }, [initial, from, kind, call, meta.field, onClose]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const on = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", on);
    return () => window.removeEventListener("beforeunload", on);
  }, [dirty]);

  const set = (patch: Item) => {
    setData((d) => ({ ...d, ...patch }));
    setDirty(true);
  };
  const title: string = data[meta.field] || "";
  const effectiveSlug = slug || slugify(title);

  const livePath = useMemo(() => (original ? `${KIND_PATH[kind]}/${original}` : null), [original, kind]);

  async function save(nextStatus: "draft" | "published") {
    setError(null);
    if (!title.trim()) return setError(`Add a ${meta.field === "name" ? "name" : "title"} first.`);
    if (!effectiveSlug) return setError("Add an address (slug) for this page.");
    if (nextStatus === "published" && kind === "blog" && !data.hook?.trim()) return setError("Add the one-line hook before publishing. It shows on cards and in search.");
    setSaving(true);
    try {
      const out = await send<{ slug: string }>("/api/admin/content", "POST", {
        kind,
        slug: effectiveSlug,
        originalSlug: original,
        status: nextStatus,
        publishAt: nextStatus === "published" && publishAt ? new Date(publishAt).toISOString() : null,
        data,
      });
      setSlug(out.slug);
      setOriginal(out.slug);
      setStatus(nextStatus);
      setLockSlug(true);
      setTouched(true);
      setDirty(false);
      toast(nextStatus === "published" ? (publishAt && new Date(publishAt) > new Date() ? "Saved. It will go live at the time you set." : "Published. It's live on the site.") : "Draft saved. Visitors can't see it yet.");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-indigo/65">Loading…</p>;

  const isArticle = kind !== "templates";

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="link inline-flex items-center gap-1.5 text-sm text-indigo/65"
          onClick={() => {
            if (!dirty || window.confirm("You have unsaved changes. Leave without saving?")) onClose();
          }}
        >
          ← Back to the list
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {original ? (
            <span className="text-sm text-indigo/65">{status === "published" ? (publishAt && new Date(publishAt) > new Date() ? "Scheduled" : "Published") : "Draft"}</span>
          ) : (
            <span className="text-sm text-indigo/65">New {meta.one}</span>
          )}
          {livePath && status === "published" ? (
            <Link href={livePath} target="_blank" className="adm-btn adm-btn-quiet">
              View live page
            </Link>
          ) : null}
          <button type="button" className="adm-btn adm-btn-quiet" disabled={saving} onClick={() => save("draft")}>
            {status === "published" && original ? "Unpublish (save as draft)" : "Save draft"}
          </button>
          <button type="button" className="adm-btn" disabled={saving} onClick={() => save("published")}>
            {saving ? "Saving…" : status === "published" ? "Save changes" : publishAt ? "Schedule" : "Publish"}
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-[#b3320b] p-3 text-sm font-medium text-[#b3320b]">
          {error}
        </p>
      ) : null}

      <Panel title="Basics">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={meta.field === "name" ? "Name" : "Title"} className="md:col-span-2">
            <TextInput
              value={title}
              max={200}
              placeholder={kind === "blog" ? 'Your ad answered "why us." Your customer asked "why now."' : ""}
              onChange={(v) => {
                set({ [meta.field]: v });
                if (!touched) setSlug(slugify(v));
              }}
            />
          </Field>

          <Field label="Address on the site" hint={`marketersbuffet.com${KIND_PATH[kind]}/${effectiveSlug || "…"}`} className="md:col-span-2">
            <div className="flex gap-2">
              <TextInput
                value={effectiveSlug}
                max={90}
                disabled={lockSlug}
                onChange={(v) => {
                  setTouched(true);
                  setSlug(slugify(v));
                  setDirty(true);
                }}
              />
              {lockSlug ? (
                <button
                  type="button"
                  className="adm-btn adm-btn-quiet shrink-0"
                  onClick={() => {
                    if (window.confirm("Changing the address breaks old links and saved bookmarks to this page. Continue?")) setLockSlug(false);
                  }}
                >
                  Change
                </button>
              ) : null}
            </div>
          </Field>

          {kind === "blog" ? (
            <>
              <Field label="Type">
                <Select value={data.tag} onChange={(tag) => set({ tag })} options={BLOG_TAGS.map((t) => ({ value: t, label: t }))} />
              </Field>
              <Field label="Date shown on the post">
                <TextInput type="date" value={data.date} onChange={(date) => set({ date })} />
              </Field>
              <Field label="One-line hook (shows on cards, search and shares)" className="md:col-span-2">
                <TextInput value={data.hook} max={300} onChange={(hook) => set({ hook })} />
              </Field>
              <div className="md:col-span-2">
                <Toggle checked={Boolean(data.featured)} onChange={(featured) => set({ featured })} label="Featured post" hint="Shown large at the top of the blog page. Only the newest featured post is used." />
              </div>
            </>
          ) : null}

          {kind === "automations" ? (
            <>
              <Field label="What it does (one line)" className="md:col-span-2">
                <TextInput value={data.what} max={300} onChange={(what) => set({ what })} />
              </Field>
              <Field label="Date shown">
                <TextInput type="date" value={data.date} onChange={(date) => set({ date })} />
              </Field>
              <Field label="Tools used" group className="md:col-span-2">
                <Chips options={TOOL_OPTIONS} value={data.tools} onChange={(tools) => set({ tools })} />
              </Field>
            </>
          ) : null}

          {kind === "ai-edge" ? (
            <>
              <Field label="Category">
                <Select value={data.tag} onChange={(tag) => set({ tag })} options={AI_TAGS.map((t) => ({ value: t, label: t }))} />
              </Field>
              <Field label="Date shown">
                <TextInput type="date" value={data.date} onChange={(date) => set({ date })} />
              </Field>
              <Field label="One line (shows on cards)" className="md:col-span-2">
                <TextInput value={data.line} max={300} onChange={(line) => set({ line })} />
              </Field>
              <Field label="Tools used" group className="md:col-span-2">
                <Chips options={TOOL_OPTIONS} value={data.tools} onChange={(tools) => set({ tools })} />
              </Field>
            </>
          ) : null}

          {kind === "templates" ? (
            <>
              <Field label="What it does (one line)" className="md:col-span-2">
                <TextInput value={data.what} max={300} onChange={(what) => set({ what })} />
              </Field>
              <Field label="Formats" group className="md:col-span-2">
                <Chips options={FORMATS} value={data.formats} onChange={(formats) => set({ formats })} />
              </Field>
            </>
          ) : null}
        </div>
      </Panel>

      {kind === "templates" ? (
        <Panel title="Price">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Toggle checked={data.price === null || data.price === undefined} onChange={(free) => set({ price: free ? null : 199, priceTbd: false })} label="Free" hint="Free templates ask for an email before the download." />
            {data.price !== null && data.price !== undefined ? (
              <>
                <Field label="Price in rupees (₹)" hint="Payments go through Razorpay. Whole rupees only.">
                  <TextInput type="number" min={1} max={100000} value={String(data.price)} onChange={(v) => set({ price: v === "" ? 0 : Number(v) })} />
                </Field>
                <div className="md:col-span-2">
                  <Toggle checked={Boolean(data.priceTbd)} onChange={(priceTbd) => set({ priceTbd })} label="Price not confirmed yet" hint="A reminder for you. It doesn't change what visitors see." />
                </div>
              </>
            ) : null}
          </div>
        </Panel>
      ) : null}

      <Panel title="Cover">
        <CoverField value={data.cover || { shape: "dots" }} onChange={(cover) => set({ cover })} />
        {kind === "templates" ? (
          <div className="mt-4 grid gap-3">
            <p className="text-sm font-medium">Preview images from inside (2 to 4)</p>
            {(data.previews || []).map((p: Item, n: number) => (
              <div key={n} className="grid grid-cols-1 gap-2">
                <CoverField label={`Preview ${n + 1}`} value={p} onChange={(v) => set({ previews: data.previews.map((x: Item, k: number) => (k === n ? v : x)) })} />
                <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ previews: data.previews.filter((_: Item, k: number) => k !== n) })}>
                  Remove preview {n + 1}
                </button>
              </div>
            ))}
            {(data.previews || []).length < 4 ? (
              <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ previews: [...(data.previews || []), { shape: "grid" }] })}>
                + Add preview
              </button>
            ) : null}
          </div>
        ) : null}
      </Panel>

      {kind === "blog" ? (
        <Panel title="Key takeaways (3 short points)">
          <p className="mb-3 text-sm text-indigo/65">Shown in a box under the intro of the post. Leave all three empty to hide the box.</p>
          <div className="grid grid-cols-1 gap-3">
            {[0, 1, 2].map((n) => (
              <Field key={n} label={`Point ${n + 1}`}>
                <TextInput value={data.takeaways?.[n] || ""} max={300} onChange={(v) => set({ takeaways: [0, 1, 2].map((k) => (k === n ? v : data.takeaways?.[k] || "")) })} />
              </Field>
            ))}
          </div>
        </Panel>
      ) : null}

      {isArticle ? (
        <Panel
          title="Page content"
          actions={
            <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setPreview((p) => !p)}>
              {preview ? "Hide preview" : "Show preview"}
            </button>
          }
        >
          {preview ? (
            <div className="mb-6 rounded-[14px] border border-indigo/12 bg-offwhite p-5 sm:p-8">
              <p className="text-[0.8rem] font-bold text-indigo/60 mb-2">Preview (the real page may differ slightly)</p>
              <h3 className="text-[1.4rem] font-extrabold tracking-[-0.02em]">{title || "Untitled"}</h3>
              {(data.hook || data.line || data.what) && <p className="text-[1.05rem] mt-3">{data.hook || data.line || data.what}</p>}
              <div className="mt-8">
                <Blocks blocks={data.body || []} page="preview" />
              </div>
            </div>
          ) : null}
          <BlockEditor blocks={data.body || []} onChange={(body) => set({ body })} />
        </Panel>
      ) : (
        <>
          <Panel title="What's inside and who it's for">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="What's inside (one item per line)">
                <TextArea value={(data.inside || []).join("\n")} rows={6} onChange={(v) => set({ inside: v.split("\n") })} />
              </Field>
              <Field label="Who it's for (one item per line)">
                <TextArea value={(data.whoFor || []).join("\n")} rows={6} onChange={(v) => set({ whoFor: v.split("\n") })} />
              </Field>
            </div>
          </Panel>
          <Panel title="Files buyers get">
            <p className="mb-3 text-sm text-indigo/65">Stored privately. Buyers only get short-lived download links, never a permanent address.</p>
            <div className="grid grid-cols-1 gap-3">
              {(data.files || []).map((f: Item, n: number) => (
                <FileRow key={n} slug={effectiveSlug} file={f} onChange={(v) => set({ files: data.files.map((x: Item, k: number) => (k === n ? v : x)) })} onRemove={() => set({ files: data.files.filter((_: Item, k: number) => k !== n) })} />
              ))}
              {(data.files || []).length < 8 ? (
                <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ files: [...(data.files || []), { label: "", key: "" }] })}>
                  + Add file
                </button>
              ) : null}
            </div>
          </Panel>
        </>
      )}

      {kind === "blog" ? (
        <Panel title="Search engines">
          <Field label="Description for Google (optional, about 150 characters)" hint="Leave empty to use the hook.">
            <TextArea value={data.seoDescription || ""} rows={2} max={300} onChange={(seoDescription) => set({ seoDescription })} />
          </Field>
        </Panel>
      ) : null}

      <Panel title="For you">
        <p className="mb-4 text-sm text-indigo/65">Decides who sees this first on the For you page, the homepage cards and the related posts. Everything is optional.</p>
        <div className="grid grid-cols-1 gap-4">
          <Field label="What it's about" group>
            <Chips options={TOPICS.map((t) => ({ value: t.id, label: t.label }))} value={data.fit?.topics || []} onChange={(topics) => set({ fit: { ...(data.fit || {}), topics } })} />
          </Field>
          <Field label="Helps people who want to" group>
            <Chips options={GOALS.map((g) => ({ value: g.id, label: g.label }))} value={data.fit?.goals || []} onChange={(goals) => set({ fit: { ...(data.fit || {}), goals } })} />
          </Field>
          <Field label="Good for" group>
            <Chips options={STAGES.map((x) => ({ value: x.id, label: x.label }))} value={data.fit?.who || []} onChange={(who) => set({ fit: { ...(data.fit || {}), who } })} />
          </Field>
          <Field label="Minutes needed" hint={kind === "blog" ? "Leave empty to use the read time." : "How long it takes to read and use."} className="max-w-xs">
            <TextInput type="number" min={1} max={600} inputMode="numeric" value={data.fit?.minutes ? String(data.fit.minutes) : ""} onChange={(v) => set({ fit: { ...(data.fit || {}), minutes: v ? Number(v) : undefined } })} />
          </Field>
        </div>
      </Panel>
      <Panel title="Publishing">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Status">
            <Select value={status} onChange={(v) => { setStatus(v as "draft" | "published"); setDirty(true); }} options={[{ value: "draft", label: "Draft: only you can see it" }, { value: "published", label: "Published: visible on the site" }]} />
          </Field>
          <Field label="Go live at (optional)" hint="Leave empty to publish right away. Pick a future time to schedule it. Scheduled pages appear within 5 minutes of that time.">
            <TextInput type="datetime-local" value={publishAt} onChange={(v) => { setPublishAt(v); setDirty(true); }} />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="adm-btn" disabled={saving} onClick={() => save(status === "published" ? "published" : "draft")}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" className="adm-btn adm-btn-quiet" disabled={saving} onClick={() => save("published")}>
            {publishAt ? "Save and schedule" : "Save and publish"}
          </button>
        </div>
      </Panel>
    </div>
  );
}
