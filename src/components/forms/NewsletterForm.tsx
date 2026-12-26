"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { track, getUtms } from "@/lib/analytics";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { WHY, WORDING } from "@/lib/sources";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Email signup (design 01): "Your email" label above a white round field, the
 * main button beside it. The main button colour follows the section (.on-*).
 * `source` is the saved label: a newsletter form is itself the agreement; the
 * masterclass waitlist asks with a tick box that starts empty.
 * `location` is only the analytics label.
 */
export function NewsletterForm({
  location,
  source = "newsletter",
  success = "You're in. See you in your inbox soon.",
  button = "Count me in",
  label = "Your email",
  renderDone,
  item,
}: {
  location: string;
  /** What the waitlist is for (a session's slug). */
  item?: string;
  source?: "newsletter" | "masterclass_waitlist";
  success?: string;
  button?: string;
  label?: string;
  /** Replaces the plain "You're in" line after signing up. */
  renderDone?: (info: { email: string; token?: string }) => ReactNode;
  /** @deprecated kept so older call sites still type-check */
  variant?: "pill" | "compact";
}) {
  const id = useId();
  const ts = useRef<TurnstileHandle>(null);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const joins = source === "newsletter";
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [token, setToken] = useState<string | undefined>();
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setErr("That email doesn't look right. Check for typos?");
      return;
    }
    setState("loading");
    setErr(null);
    try {
      const r = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source, item, consent: joins || consent, page: window.location.pathname, utm: getUtms(), token: await ts.current?.wait() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Something broke on our end. Try again in a moment.");
      setToken(typeof d.token === "string" ? d.token : undefined);
      setState("done");
      track({ event: "newsletter_signup", location });
    } catch (x) {
      setState("idle");
      setErr((x as Error).message);
      ts.current?.reset();
    }
  }

  if (state === "done") {
    if (renderDone) return <>{renderDone({ email: email.trim(), token })}</>;
    return (
      <p role="status" className="h4">
        {success}
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <label htmlFor={`${id}-e`} className="label mb-2 block">
        {label}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={`${id}-e`}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErr(null);
          }}
          aria-invalid={err ? true : undefined}
          aria-describedby={err ? `${id}-err` : undefined}
          className="field min-w-0 flex-1"
        />
        <button type="submit" disabled={state === "loading"} className="btn btn-main shrink-0">
          {state === "loading" ? "Sending…" : button}
        </button>
      </div>
      {joins ? (
        <p className="mt-2 text-[0.9rem] font-semibold">{WORDING.newsletterForm}</p>
      ) : (
        <>
          <p className="mt-2 text-[0.9rem] font-semibold">{WHY.waitlist}</p>
          <label className="mt-2 flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] h-5 w-5 shrink-0 accent-[#1a0b4b]" />
            <span>{WORDING.newsletterTick}</span>
          </label>
        </>
      )}
      <Turnstile ref={ts} />
      {err ? (
        <p id={`${id}-err`} role="alert" className="mt-2 text-[0.95rem] font-bold">
          {err}
        </p>
      ) : null}
    </form>
  );
}
