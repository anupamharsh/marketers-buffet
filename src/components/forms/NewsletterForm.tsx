"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { track, getUtms } from "@/lib/analytics";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Email signup (design 01): "Your email" label above a white round field, the
 * main button beside it. The main button colour follows the section (.on-*).
 * Also used for the masterclass waitlist (location "masterclass_waitlist").
 */
export function NewsletterForm({
  location,
  success = "You're in. See you in your inbox soon.",
  button = "Count me in",
  label = "Your email",
}: {
  location: string;
  success?: string;
  button?: string;
  label?: string;
  /** @deprecated kept so older call sites still type-check */
  variant?: "pill" | "compact";
}) {
  const id = useId();
  const ts = useRef<TurnstileHandle>(null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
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
        body: JSON.stringify({ email: email.trim(), location, utm: getUtms(), token: await ts.current?.wait() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Something broke on our end. Try again in a moment.");
      setState("done");
      track({ event: "newsletter_signup", location });
    } catch (x) {
      setState("idle");
      setErr((x as Error).message);
      ts.current?.reset();
    }
  }

  if (state === "done") {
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
      <Turnstile ref={ts} />
      {err ? (
        <p id={`${id}-err`} role="alert" className="mt-2 text-[0.95rem] font-bold">
          {err}
        </p>
      ) : null}
    </form>
  );
}
