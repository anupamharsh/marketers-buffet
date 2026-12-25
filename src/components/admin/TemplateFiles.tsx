"use client";
import { useState } from "react";
import { toast } from "@/components/ui/Toaster";
import { fail, Field, TextInput, useAdminApi, type Item } from "./kit";

/** One file buyers get with a template: the button label and the private upload. */
export function FileRow({ slug, file, onChange, onRemove }: { slug: string; file: Item; onChange: (f: Item) => void; onRemove: () => void }) {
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
