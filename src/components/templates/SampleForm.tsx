"use client";
import { useId, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { getUtms } from "@/lib/analytics";
import { WHY, WORDING } from "@/lib/sources";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Paid templates: a few real pages, sent by email (round 2 suggested additions). */
export function SampleForm({ slug, label }: { slug: string; label: string }) {
  const id = useId();
  const { session, api } = useAuth();
  const ts = useRef<TurnstileHandle>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!session && !EMAIL_RE.test(email.trim())) return setErr("That email doesn't look right. Check for typos?");
    setState("busy");
    setErr(null);
    try {
      const r = await api("/api/templates/sample", { method: "POST", body: JSON.stringify({ slug, email: email.trim(), consent, page: window.location.pathname, utm: getUtms(), token: await ts.current?.wait() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Something broke on our end. Try again in a moment.");
      setState("done");
    } catch (x) {
      setErr((x as Error).message);
      setState("idle");
      ts.current?.reset();
    }
  }
  if (state === "done")
    return (
      <p role="status" className="mt-4 rounded-[16px] bg-mint p-4 font-bold">
        Sent. Check your inbox for the sample pages.
      </p>
    );
  if (!open)
    return (
      <button type="button" className="btn btn-second mt-4" onClick={() => setOpen(true)}>
        {label || "Get free sample pages"}
      </button>
    );
  return (
    <form onSubmit={submit} noValidate className="mt-4 grid gap-3 rounded-[20px] border border-indigo/14 bg-white p-5">
      <p className="h4">Free sample pages by email</p>
      {!session ? (
        <>
          <label htmlFor={`${id}-e`} className="label">
            Your email
          </label>
          <input id={`${id}-e`} type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={`${id}-why`} />
          <p id={`${id}-why`} className="-mt-1 text-[0.9rem] font-semibold">
            {WHY.sample}
          </p>
        </>
      ) : null}
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] h-5 w-5 shrink-0 accent-[#1a0b4b]" />
        <span>{WORDING.newsletterTick}</span>
      </label>
      <Turnstile ref={ts} />
      <button type="submit" className="btn btn-main" disabled={state === "busy"}>
        {state === "busy" ? "Sending…" : "Send me the sample"}
      </button>
      {err ? (
        <p role="alert" className="text-[0.95rem] font-bold text-[#b3320b]">
          {err}
        </p>
      ) : null}
    </form>
  );
}
