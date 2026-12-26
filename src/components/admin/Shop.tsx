"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui/Toaster";
import { formatDate } from "@/lib/text";
import { Field, Panel, Select, TextArea, TextInput, Toggle, fail, useAdminApi, type Item } from "./kit";

/* Coupons and host applications (owner only). */

const day = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");

export function Coupons() {
  const { call, send } = useAdminApi();
  const [rows, setRows] = useState<Item[] | null>(null);
  const [f, setF] = useState<Item | null>(null);
  const load = useCallback(() => call("/api/admin/coupons").then((d) => setRows(d.rows)).catch(fail), [call]);
  useEffect(() => {
    void load();
  }, [load]);
  async function save() {
    try {
      await send("/api/admin/coupons", "POST", { action: "save", ...f, starts_at: f?.starts_at ? `${f.starts_at}T00:00:00+05:30` : null, expires_at: f?.expires_at ? `${f.expires_at}T23:59:59+05:30` : null, products: String(f?.productsText ?? "").split(/[\n,]/).map((s) => s.trim()).filter(Boolean) });
      toast("Saved.");
      setF(null);
      void load();
    } catch (e) {
      fail(e);
    }
  }
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-extrabold">Coupons</h2>
          <p className="text-sm text-indigo/65">Codes buyers type at checkout. Counted when the payment arrives.</p>
        </div>
        <button type="button" className="adm-btn" onClick={() => setF({ kind: "percent", value: 10, active: true, members_only: false })}>
          + New code
        </button>
      </div>
      {f ? (
        <Panel title={f.created_at ? `Edit ${f.code}` : "New code"}>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Code" hint="Letters, numbers, - and _">
              <TextInput value={f.code ?? ""} max={30} onChange={(code) => setF({ ...f, code: code.toUpperCase() })} />
            </Field>
            <Field label="Kind">
              <Select value={f.kind} onChange={(kind) => setF({ ...f, kind })} options={[{ value: "percent", label: "Percent off" }, { value: "flat", label: "Rupees off" }]} />
            </Field>
            <Field label={f.kind === "flat" ? "Rupees off" : "Percent off"}>
              <TextInput type="number" value={String(f.value ?? "")} onChange={(value) => setF({ ...f, value })} />
            </Field>
            <Field label="Starts">
              <input type="date" className="adm-field" value={day(f.starts_at)} onChange={(e) => setF({ ...f, starts_at: e.target.value })} />
            </Field>
            <Field label="Ends" hint="For early-bird codes too">
              <input type="date" className="adm-field" value={day(f.expires_at)} onChange={(e) => setF({ ...f, expires_at: e.target.value })} />
            </Field>
            <Field label="Uses in total" hint="Empty: no limit">
              <TextInput type="number" value={String(f.max_uses ?? "")} onChange={(max_uses) => setF({ ...f, max_uses })} />
            </Field>
            <Field label="Uses per person" hint="By email. Empty: no limit">
              <TextInput type="number" value={String(f.per_user ?? "")} onChange={(per_user) => setF({ ...f, per_user })} />
            </Field>
            <Field label="Only on" className="md:col-span-2" hint="Empty: everything. Or one per line: template:viral-reel-playbook, masterclass:writing-hooks, ebook:…, sticker_pack:…">
              <TextArea rows={3} value={f.productsText ?? (f.products ?? []).join("\n")} onChange={(productsText) => setF({ ...f, productsText })} />
            </Field>
            <Field label="Note (only you see it)" className="md:col-span-3">
              <TextInput value={f.note ?? ""} max={200} onChange={(note) => setF({ ...f, note })} />
            </Field>
          </div>
          <div className="mt-4 grid gap-3">
            <Toggle checked={Boolean(f.members_only)} onChange={(members_only) => setF({ ...f, members_only })} label="Members only" hint="Works only for signed-in people" />
            <Toggle checked={f.active !== false} onChange={(active) => setF({ ...f, active })} label="On" />
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="adm-btn" onClick={save}>
              Save
            </button>
            <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setF(null)}>
              Cancel
            </button>
          </div>
        </Panel>
      ) : null}
      {rows?.length ? (
        <ul className="grid gap-2">
          {rows.map((c) => (
            <li key={c.code} className="flex flex-wrap items-center gap-3 rounded-[14px] border border-indigo/12 bg-white p-4">
              <span className="font-mono font-extrabold">{c.code}</span>
              <span className="min-w-0 flex-1 text-sm">
                {c.kind === "percent" ? `${c.value}% off` : `₹${c.value} off`}
                {c.products?.length ? ` · ${c.products.length} product${c.products.length === 1 ? "" : "s"}` : " · everything"}
                {c.expires_at ? ` · until ${formatDate(c.expires_at)}` : ""}
                {c.members_only ? " · members" : ""} · used {c.uses}
                {c.max_uses ? ` of ${c.max_uses}` : ""} · ₹{(c.given / 100).toLocaleString("en-IN")} given
              </span>
              <span className="adm-pill">{c.active ? "On" : "Off"}</span>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => setF({ ...c })}>
                Edit
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-quiet !min-h-9"
                onClick={async () => {
                  if (!window.confirm(`Delete ${c.code}?`)) return;
                  await send("/api/admin/coupons", "POST", { action: "delete", code: c.code }).catch(fail);
                  void load();
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : rows ? (
        <p className="rounded-[14px] bg-white p-5 text-sm">No codes yet.</p>
      ) : (
        <p>Loading…</p>
      )}
    </div>
  );
}

const HOST_STATUS = [
  { value: "new", label: "New" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "contacted", label: "Contacted" },
  { value: "confirmed", label: "Confirmed" },
  { value: "declined", label: "Declined" },
];
const LABELS: Record<string, string> = { name: "Name", phone: "Phone", role: "Role", links: "Links", followers: "Followers", topic: "Topic", outcomes: "Outcomes", audience: "For", past: "Past teaching", dates: "Dates" };

export function HostApplications() {
  const { call, send } = useAdminApi();
  const [rows, setRows] = useState<Item[] | null>(null);
  const [status, setStatus] = useState("new");
  const load = useCallback(() => call("/api/admin/hosts").then((d) => setRows(d.rows)).catch(fail), [call]);
  useEffect(() => {
    void load();
  }, [load]);
  const shown = (rows ?? []).filter((r) => status === "all" || r.status === status);
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[1.125rem] font-extrabold">Host applications</h2>
        <div className="w-[200px]">
          <Select value={status} onChange={setStatus} options={[...HOST_STATUS, { value: "all", label: "All" }]} />
        </div>
      </div>
      {shown.length ? (
        <ul className="grid gap-3">
          {shown.map((a) => (
            <li key={a.id} className="grid gap-3 rounded-[14px] border border-indigo/12 bg-white p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{a.data.topic}</span>
                  <span className="block text-sm text-indigo/65">
                    {a.data.name} · <a href={`mailto:${a.email}`} className="underline">{a.email}</a> · {formatDate(a.created_at)}
                  </span>
                </span>
                <div className="w-[170px]">
                  <Select
                    value={a.status}
                    onChange={async (s) => {
                      setRows((rows ?? []).map((x) => (x.id === a.id ? { ...x, status: s } : x)));
                      await send("/api/admin/hosts", "POST", { id: a.id, status: s }).catch(fail);
                    }}
                    options={HOST_STATUS}
                  />
                </div>
              </div>
              <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[140px_1fr]">
                {Object.entries(LABELS).map(([k, l]) =>
                  a.data[k] ? (
                    <div key={k} className="contents">
                      <dt className="font-bold">{l}</dt>
                      <dd className="whitespace-pre-line break-words">{a.data[k]}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
              <TextArea rows={2} value={a.note ?? ""} placeholder="Your notes" onChange={(note) => setRows((rows ?? []).map((x) => (x.id === a.id ? { ...x, note } : x)))} />
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9 justify-self-start" onClick={() => send("/api/admin/hosts", "POST", { id: a.id, note: a.note ?? "" }).then(() => toast("Note saved.")).catch(fail)}>
                Save note
              </button>
            </li>
          ))}
        </ul>
      ) : rows ? (
        <p className="rounded-[14px] bg-white p-5 text-sm">Nothing here.</p>
      ) : (
        <p>Loading…</p>
      )}
    </div>
  );
}
