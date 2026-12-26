"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { track, getUtms } from "@/lib/analytics";

const FIELDS: { k: string; label: string; type?: string; required?: boolean; long?: boolean; hint?: string }[] = [
  { k: "name", label: "Your name", required: true },
  { k: "email", label: "Email", type: "email", required: true },
  { k: "phone", label: "Phone", type: "tel", required: true },
  { k: "role", label: "Current role and company", required: true },
  { k: "links", label: "LinkedIn, Instagram or portfolio", required: true },
  { k: "followers", label: "Follower count (optional)" },
  { k: "topic", label: "The topic you'd teach", required: true },
  { k: "outcomes", label: "Three things people will learn", required: true, long: true, hint: "One per line." },
  { k: "audience", label: "Who it's for", required: true },
  { k: "past", label: "Past teaching or speaking (optional link)" },
  { k: "dates", label: "Preferred dates" },
];

/** The host application (functional spec). Goes to the dashboard as New. */
export function HostForm() {
  const ts = useRef<TurnstileHandle>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const missing = FIELDS.find((x) => x.required && !f[x.k]?.trim());
    if (missing) return setErr(`${missing.label} is needed.`);
    setState("busy");
    setErr(null);
    try {
      const r = await fetch("/api/host/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, utm: getUtms(), token: await ts.current?.wait() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Something broke on our end. Try again in a moment.");
      track({ event: "host_apply" });
      setState("done");
    } catch (x) {
      setErr((x as Error).message);
      setState("idle");
      ts.current?.reset();
    }
  }
  if (state === "done")
    return (
      <p role="status" className="h4">
        Thanks. Your application is in. Harsh will reply within a week.
      </p>
    );
  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {FIELDS.map((x) => (
        <label key={x.k} className={`grid gap-1.5 text-[0.95rem] font-semibold ${x.long || x.k === "topic" ? "sm:col-span-2" : ""}`}>
          {x.label}
          {x.long ? (
            <textarea className="field min-h-28 !rounded-[18px] py-3" maxLength={1000} value={f[x.k] ?? ""} onChange={(e) => setF({ ...f, [x.k]: e.target.value })} />
          ) : (
            <input className="field" type={x.type ?? "text"} maxLength={x.k === "links" ? 400 : 200} value={f[x.k] ?? ""} onChange={(e) => setF({ ...f, [x.k]: e.target.value })} />
          )}
          {x.hint ? <span className="text-[0.85rem] font-normal">{x.hint}</span> : null}
        </label>
      ))}
      <div className="sm:col-span-2">
        <p className="text-[0.85rem]">Your details are only used to reply about hosting. They are not added to the newsletter.</p>
        <Turnstile ref={ts} />
        <button type="submit" className="btn btn-main mt-3" disabled={state === "busy"}>
          {state === "busy" ? "Sending…" : "Send application"}
        </button>
        {err ? (
          <p role="alert" className="mt-2 font-bold text-[#b3320b]">
            {err}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** host_guide_view (functional spec, tracking events). */
export function TrackGuide({ slug }: { slug: string }) {
  useEffect(() => track({ event: "host_guide_view", guide: slug }), [slug]);
  return null;
}
