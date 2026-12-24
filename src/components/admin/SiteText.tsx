"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import { COPY, COPY_DEFAULTS, COPY_GROUPS, type CopyField } from "@/content/copy";
import { Markdownish } from "@/components/legal/Markdownish";
import { toast } from "@/components/ui/Toaster";
import { fail, Field, move, Panel, TextArea, TextInput, useAdminApi } from "./kit";
import { MediaPicker } from "./Media";

type Photo = { src: string; alt: string };

function PhotosField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  let photos: Photo[] = [];
  try {
    photos = JSON.parse(value || "[]");
  } catch {}
  const set = (p: Photo[]) => onChange(JSON.stringify(p));
  return (
    <div className="grid grid-cols-1 gap-3">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {photos.map((p, n) => (
          <li key={p.src} className="grid grid-cols-1 gap-2 rounded-xl border border-indigo/12 p-3">
            <img src={p.src} alt={p.alt} className="aspect-[4/5] w-full max-w-[160px] rounded-lg object-cover" />
            <TextInput value={p.alt} max={200} placeholder="Describe the photo" onChange={(alt) => set(photos.map((x, k) => (k === n ? { ...x, alt } : x)))} />
            <span className="flex gap-2">
              <button type="button" className="adm-btn adm-btn-quiet" disabled={n === 0} onClick={() => set(move(photos, n, n - 1))}>
                ← Earlier
              </button>
              <button type="button" className="adm-btn adm-btn-quiet" disabled={n === photos.length - 1} onClick={() => set(move(photos, n, n + 1))}>
                Later →
              </button>
              <button type="button" className="adm-btn adm-btn-quiet" onClick={() => set(photos.filter((_, k) => k !== n))}>
                Remove
              </button>
            </span>
          </li>
        ))}
      </ul>
      {photos.length < 5 ? (
        <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => setOpen(true)}>
          + Add photos
        </button>
      ) : null}
      <MediaPicker multiple open={open} onClose={() => setOpen(false)} onPick={(picked) => set([...photos, ...picked.map((p) => ({ src: p.url, alt: p.alt }))].slice(0, 5))} />
    </div>
  );
}

function Control({ f, value, onChange }: { f: CopyField; value: string; onChange: (v: string) => void }) {
  const [preview, setPreview] = useState(false);
  switch (f.type) {
    case "line":
      return <TextInput value={value} onChange={onChange} max={300} />;
    case "text":
      return <TextArea value={value} rows={4} max={3000} onChange={onChange} />;
    case "list":
      return <TextArea value={value} rows={Math.min(10, value.split("\n").length + 1)} max={3000} onChange={onChange} />;
    case "photos":
      return <PhotosField value={value} onChange={onChange} />;
    case "markdown":
      return (
        <div className="grid grid-cols-1 gap-2">
          <TextArea value={value} rows={14} max={20000} mono onChange={onChange} />
          <div className="flex flex-wrap items-center gap-3 text-xs text-indigo/65">
            <span>
              <code>## Heading</code> · <code>- bullet</code> · blank line for a new paragraph · <code>**bold**</code> · <code>[text](link)</code> · <code>{"{email}"}</code> = contact email
            </span>
            <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setPreview((p) => !p)}>
              {preview ? "Hide preview" : "Preview"}
            </button>
          </div>
          {preview ? (
            <div className="reading rounded-xl border border-indigo/12 bg-offwhite p-5">
              <Markdownish text={value} email="you@example.com" />
            </div>
          ) : null}
        </div>
      );
  }
}

/** Every editable piece of text on the site, grouped. Changes go live as soon as you save. */
export function SiteText() {
  const { call, send } = useAdminApi();
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [group, setGroup] = useState(COPY_GROUPS[0]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call("/api/admin/copy")
      .then((d) => {
        setValues(d.values);
        setSaved(d.values);
      })
      .catch((e) => {
        fail(e);
        setValues({ ...COPY_DEFAULTS });
      });
  }, [call]);

  const fields = useMemo(() => COPY.filter((f) => f.group === group), [group]);
  const changed = (g: string) => COPY.filter((f) => f.group === g && values && values[f.key] !== saved[f.key]);
  const dirty = changed(group);

  async function save() {
    if (!values) return;
    setBusy(true);
    try {
      const patch: Record<string, string> = {};
      for (const f of dirty) patch[f.key] = values[f.key];
      await send("/api/admin/copy", "PUT", { values: patch });
      setSaved((s) => ({ ...s, ...patch }));
      toast("Saved. The site updates within a minute.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  if (!values) return <p className="text-indigo/65">Loading…</p>;

  return (
    <div className="grid grid-cols-1 gap-5">
      <div>
        <h2 className="text-[1.125rem] font-extrabold">Site text</h2>
        <p className="mt-1 max-w-2xl text-sm text-indigo/65">Change the words on the site: homepage, page intros, your story, contact details and the legal pages. Clear a box and save to go back to the original text.</p>
      </div>
      <div role="group" aria-label="Text groups" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
        {COPY_GROUPS.map((g) => (
          <button key={g} type="button" className="adm-chip shrink-0" aria-pressed={group === g} onClick={() => setGroup(g)}>
            {g}
            {changed(g).length ? <span className="ml-1 h-2 w-2 rounded-full bg-blue" aria-label="has unsaved changes" /> : null}
          </button>
        ))}
      </div>
      <Panel
        actions={
          <button type="button" className="adm-btn" disabled={busy || !dirty.length} onClick={save}>
            {busy ? "Saving…" : dirty.length ? `Save ${dirty.length} change${dirty.length > 1 ? "s" : ""}` : "Saved"}
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-5">
          {fields.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint} group={f.type === "photos" || f.type === "markdown"}>
              <Control f={f} value={values[f.key] ?? ""} onChange={(v) => setValues((s) => ({ ...(s as Record<string, string>), [f.key]: v }))} />
            </Field>
          ))}
        </div>
      </Panel>
    </div>
  );
}
