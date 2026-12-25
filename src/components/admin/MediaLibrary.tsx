"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/text";
import { toast } from "@/components/ui/Toaster";
import { fail, useAdminApi, type Item } from "./kit";
import { useUploader } from "./Media";

/** All uploaded images: upload, rename the alt text, copy the link, delete. */
export function MediaLibrary() {
  const { call, send } = useAdminApi();
  const upload = useUploader();
  const [media, setMedia] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [term, setTerm] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    call(`/api/admin/media${term.trim() ? `?q=${encodeURIComponent(term.trim())}` : ""}`)
      .then((d) => setMedia(d.media))
      .catch((e) => {
        setMedia([]);
        fail(e);
      });
  }, [call, term]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function files(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(list)) await upload(f, f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
      toast("Uploaded.");
      load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-extrabold">Pictures</h2>
          <p className="mt-1 text-sm text-indigo/65">One library for every picture on the site: search it and reuse pictures. JPG, PNG, WebP or SVG, up to 8 MB. Use real work and real people: no stock photos.</p>
        </div>
        <label className={`adm-btn cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Uploading…" : "Upload images"}
          <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => files(e.target.files)} />
        </label>
      </div>
      <input type="search" className="adm-field max-w-xs" placeholder="Search by alt text or file name" aria-label="Search pictures" value={term} onChange={(e) => setTerm(e.target.value)} />
      {media === null ? (
        <p className="text-indigo/65">Loading…</p>
      ) : media.length === 0 ? (
        <p className="rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">{term ? "No pictures match that." : "No pictures yet."}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((m) => (
            <li key={m.id} className="overflow-hidden rounded-[14px] border border-indigo/12 bg-white">
              <img src={m.url} alt={m.alt || ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <div className="grid grid-cols-1 gap-2 p-3">
                <input
                  className="adm-field !min-h-10 text-sm"
                  aria-label="Alt text"
                  defaultValue={m.alt || ""}
                  placeholder="Alt text"
                  maxLength={200}
                  onBlur={async (e) => {
                    if (e.target.value === (m.alt || "")) return;
                    try {
                      await send("/api/admin/media", "PATCH", { id: m.id, alt: e.target.value });
                      m.alt = e.target.value;
                      toast("Saved.");
                    } catch (x) {
                      fail(x);
                    }
                  }}
                />
                <p className="text-xs text-indigo/65">
                  {m.width && m.height ? `${m.width} × ${m.height} px · ` : ""}{m.created_at ? formatDate(m.created_at) : ""} · {m.size ? `${Math.round(m.size / 1024)} KB` : ""} · {m.created_by}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="adm-btn adm-btn-quiet"
                    onClick={async () => {
                      await navigator.clipboard.writeText(m.url).catch(() => {});
                      toast("Link copied.");
                    }}
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn-quiet"
                    onClick={async () => {
                      if (!window.confirm("Delete this picture? Any page that uses it will lose it.")) return;
                      try {
                        await send("/api/admin/media", "DELETE", { id: m.id });
                        load();
                      } catch (x) {
                        fail(x);
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
