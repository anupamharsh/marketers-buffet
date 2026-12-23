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
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    call("/api/admin/media")
      .then((d) => setMedia(d.media))
      .catch((e) => {
        setMedia([]);
        fail(e);
      });
  }, [call]);
  useEffect(load, [load]);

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
          <h2 className="t-h3 text-ink">Images</h2>
          <p className="mt-1 text-sm text-muted">Everything you upload lives here. Use real work and real people: no stock photos.</p>
        </div>
        <label className={`btn btn-primary cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
          {busy ? "Uploading…" : "Upload images"}
          <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" onChange={(e) => files(e.target.files)} />
        </label>
      </div>
      {media === null ? (
        <p className="text-muted">Loading…</p>
      ) : media.length === 0 ? (
        <p className="rounded-[18px] border border-line bg-surface p-8 text-center text-muted">No images yet.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((m) => (
            <li key={m.id} className="overflow-hidden rounded-[18px] border border-line bg-surface">
              <img src={m.url} alt={m.alt || ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <div className="grid grid-cols-1 gap-2 p-3">
                <input
                  className="field !min-h-10 text-sm"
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
                <p className="text-xs text-muted">
                  {m.created_at ? formatDate(m.created_at) : ""} · {m.size ? `${Math.round(m.size / 1024)} KB` : ""} · {m.created_by}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={async () => {
                      await navigator.clipboard.writeText(m.url).catch(() => {});
                      toast("Link copied.");
                    }}
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={async () => {
                      if (!window.confirm("Delete this image? Any page that uses it will show a broken image.")) return;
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
