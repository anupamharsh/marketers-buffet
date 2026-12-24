"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, type ReactNode } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { toast } from "@/components/ui/Toaster";

/** Small helpers shared by every admin screen. */

export type Item = Record<string, any>;

/** fetch → JSON with the signed-in token. Throws an Error whose message is safe to show. */
export function useAdminApi() {
  const { api } = useAuth();
  const call = useCallback(
    async <T = any,>(path: string, init?: RequestInit): Promise<T> => {
      const r = await api(path, init);
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Something went wrong. Try again.");
      return d as T;
    },
    [api],
  );
  const send = useCallback(<T = any,>(path: string, method: string, body: unknown) => call<T>(path, { method, body: JSON.stringify(body) }), [call]);
  return { call, send, raw: api };
}

export const fail = (e: unknown) => toast(e instanceof Error ? e.message : "Something went wrong.");

export function Field({ label, hint, children, className = "", group = false }: { label: string; hint?: string; children: ReactNode; className?: string; group?: boolean }) {
  // Single inputs sit inside the label (click the text to focus). Groups of buttons use a labelled group instead.
  const Wrap = group ? "div" : "label";
  return (
    <Wrap className={`grid grid-cols-1 content-start gap-1.5 ${className}`} {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="text-xs text-indigo/65">{hint}</span> : null}
    </Wrap>
  );
}

export function TextInput({ value, onChange, placeholder, max, ...rest }: { value: string; onChange: (v: string) => void; placeholder?: string; max?: number } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return <input {...rest} className="adm-field" value={value ?? ""} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export function TextArea({ value, onChange, rows = 4, placeholder, max, mono = false }: { value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; max?: number; mono?: boolean }) {
  return <textarea className={`adm-field ${mono ? "text-[0.85rem]" : ""}`} rows={rows} value={value ?? ""} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select className="adm-field appearance-none bg-[length:16px] pr-10" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-2xl border border-indigo/12 px-4 py-2.5">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="block text-xs text-indigo/65">{hint}</span> : null}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#1a0b4b]" />
    </label>
  );
}

/** Pick several from a list, shown as chips. */
export function Chips({ options, value, onChange }: { options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" className="adm-chip !min-h-9 !px-3 text-sm" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Panel({ title, children, actions, className = "" }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[14px] border border-indigo/12 bg-white p-5 sm:p-6 ${className}`}>
      {title || actions ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title ? <h2 className="text-[1.125rem] font-extrabold">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export const statusPill = (status: string, publishAt?: string | null) => {
  const scheduled = status === "published" && publishAt && Date.parse(publishAt) > Date.now();
  const label = scheduled ? "Scheduled" : status === "published" ? "Published" : "Draft";
  return <span className={`adm-pill ${label === "Published" ? "bg-mint" : "bg-indigo/[0.07]"}`}>{label}</span>;
};

/** Move an array item up or down. */
export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’"“”]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
