"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";
import { fail, Field, TextInput, useAdminApi, type Item } from "./kit";

type Pick = { url: string; alt: string };

/** Uploads one image: asks the server for a signed link, then sends the file straight to storage. */
export function useUploader() {
  const { send } = useAdminApi();
  return useCallback(
    async (file: File, alt = ""): Promise<Pick> => {
      if (file.size > 10 * 1024 * 1024) throw new Error("Images can be up to 10 MB.");
      const out = await send<{ uploadUrl: string; url: string }>("/api/admin/upload", "POST", { target: "image", name: file.name, type: file.type, size: file.size, alt });
      const put = await fetch(out.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!put.ok) throw new Error("The upload didn't finish. Check your connection and try again.");
      return { url: out.url, alt };
    },
    [send],
  );
}

/** Modal: upload new images or pick from the library. */
export function MediaPicker({ open, onClose, onPick, multiple = false }: { open: boolean; onClose: () => void; onPick: (items: Pick[]) => void; multiple?: boolean }) {
  const { call } = useAdminApi();
  const upload = useUploader();
  const input = useRef<HTMLInputElement>(null);
  const [media, setMedia] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState<Pick[]>([]);

  const load = useCallback(() => {
    call("/api/admin/media")
      .then((d) => setMedia(d.media))
      .catch((e) => {
        setMedia([]);
        fail(e);
      });
  }, [call]);
  useEffect(() => {
    if (open) {
      setChosen([]);
      load();
    }
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function files(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    const done: Pick[] = [];
    try {
      for (const f of Array.from(list)) done.push(await upload(f, f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ")));
      toast(done.length === 1 ? "Uploaded." : `${done.length} images uploaded.`);
      if (!multiple && done.length === 1) {
        onPick(done);
        onClose();
        return;
      }
      load();
      setChosen((c) => (multiple ? [...c, ...done] : done));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const toggle = (m: Item) => {
    const pick = { url: m.url as string, alt: (m.alt as string) || "" };
    setChosen((c) => (c.some((x) => x.url === pick.url) ? c.filter((x) => x.url !== pick.url) : multiple ? [...c, pick] : [pick]));
  };

  return (
    <div className="fixed inset-0 z-[170] flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:py-12" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Choose an image" className="w-full max-w-3xl rounded-[14px] border border-indigo/12 bg-offwhite p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.125rem] font-extrabold">Choose an image</h2>
          <button type="button" className="adm-btn adm-btn-quiet !w-10 !p-0" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" multiple={multiple} className="sr-only" id="mb-upload" onChange={(e) => files(e.target.files)} />
          <label htmlFor="mb-upload" className={`adm-btn cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
            {busy ? "Uploading…" : "Upload from your computer"}
          </label>
          <p className="text-sm text-indigo/65">PNG, JPG, WebP, GIF or AVIF, up to 10 MB. Photos of real work and real people work best.</p>
        </div>
        <div className="mt-6">
          {media === null ? (
            <p className="text-indigo/65">Loading…</p>
          ) : media.length === 0 ? (
            <p className="rounded-[14px] border border-indigo/12 p-8 text-center text-indigo/65">No images yet. Upload the first one above.</p>
          ) : (
            <ul className="grid max-h-[50vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
              {media.map((m) => {
                const on = chosen.some((c) => c.url === m.url);
                return (
                  <li key={m.id}>
                    <button type="button" onClick={() => (multiple ? toggle(m) : (onPick([{ url: m.url, alt: m.alt || "" }]), onClose()))} aria-pressed={on} className={`group block w-full overflow-hidden rounded-xl border text-left ${on ? "border-accent ring-2 ring-accent" : "border-indigo/12"}`}>
                      <img src={m.url} alt={m.alt || ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                      <span className="block truncate px-2 py-1.5 text-xs text-indigo/65">{m.alt || m.path.split("/").pop()}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {multiple ? (
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-sm text-indigo/65">{chosen.length} selected</span>
            <button
              type="button"
              className="adm-btn"
              disabled={!chosen.length}
              onClick={() => {
                onPick(chosen);
                onClose();
              }}
            >
              Use selected
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** One image with its alt text: preview, choose, remove. */
export function ImageField({ label, value, onChange, hint }: { label: string; value: { src?: string; alt?: string }; onChange: (v: { src?: string; alt: string }) => void; hint?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid grid-cols-1 gap-2">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex flex-wrap items-start gap-3">
        {value.src ? <img src={value.src} alt={value.alt || ""} className="h-24 w-32 rounded-xl border border-indigo/12 object-cover" /> : <span className="grid h-24 w-32 place-items-center rounded-xl border border-dashed border-indigo/12 text-xs text-indigo/65">No image</span>}
        <div className="grid grid-cols-1 gap-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setOpen(true)}>
              {value.src ? "Change image" : "Add image"}
            </button>
            {value.src ? (
              <button type="button" className="adm-btn adm-btn-quiet" onClick={() => onChange({ src: undefined, alt: value.alt || "" })}>
                Remove
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <Field label="Alt text (describes the image for screen readers)">
        <TextInput value={value.alt || ""} max={200} onChange={(alt) => onChange({ src: value.src, alt })} placeholder="What the image shows" />
      </Field>
      {hint ? <p className="text-xs text-indigo/65">{hint}</p> : null}
      <MediaPicker open={open} onClose={() => setOpen(false)} onPick={([p]) => onChange({ src: p.url, alt: value.alt || p.alt })} />
    </div>
  );
}
