"use client";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { Icon } from "@/components/ui/Icon";
import { getUtms, track } from "@/lib/analytics";
import { WHY, WORDING } from "@/lib/sources";
import { checkout } from "@/lib/checkout";
import { CouponField } from "@/components/forms/CouponField";

type Link_ = { label: string; url: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Free: "Download" asks for an email first (skipped when signed in). The newsletter
 * is a separate tick box that starts empty. Paid: "Buy now" opens Razorpay Checkout; the
 * server creates the order, verifies the payment and returns the files.
 */
export function TemplateAction({ slug, name, price }: { slug: string; name: string; price: number | null }) {
  const id = useId();
  const { session, api } = useAuth();
  const ts = useRef<TurnstileHandle>(null);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [links, setLinks] = useState<Link_[] | null>(null);
  const [coupon, setCoupon] = useState("");
  const free = price === null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!session && !EMAIL_RE.test(email.trim())) return setErr("That email doesn't look right. Check for typos?");
    setBusy(true);
    try {
      if (free) await download();
      else await buy();
    } catch (x) {
      setErr((x as Error).message);
      ts.current?.reset();
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const r = await api("/api/templates/download", { method: "POST", body: JSON.stringify({ slug, email: email.trim(), consent, page: window.location.pathname, utm: getUtms(), token: await ts.current?.wait() }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.message || "Something broke on our end. Try again in a moment.");
    setLinks(d.links);
    track({ event: "template_download", template_name: name });
    if (d.links?.[0]) window.location.assign(d.links[0].url);
  }

  async function buy() {
    const r = await checkout({ api, items: [{ kind: "template", slug }], email: email.trim(), consent, coupon, token: await ts.current?.wait() });
    setLinks(r.links);
    track({ event: "template_purchase", template_name: name, price: price ?? 0 });
  }

  if (links) {
    return (
      <div role="status">
        <p className="flex items-center gap-2.5 font-extrabold">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-mint text-indigo">
            <Icon name="check" size={15} />
          </span>
          {free ? "Your download has started." : "Paid. It's yours."}
        </p>
        <ul className="mt-4 grid gap-2">
          {links.map((l) => (
            <li key={l.url}>
              <a href={l.url} className="btn btn-main w-full justify-between">
                {l.label} <Icon name="arrow-right" size={16} />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[0.9rem] font-semibold">
          {session ? (
            <>
              These links expire soon. Download again any time from{" "}
              <Link href={free ? "/account?tab=downloads" : "/account?tab=purchases"} className="link">
                your account
              </Link>
              .
            </>
          ) : (
            <>
              These links expire soon. To download again later,{" "}
              <Link href="/signin?next=/account" className="link">
                sign in
              </Link>{" "}
              with the same email.
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3">
      {!session ? (
        <>
          <label htmlFor={`${id}-e`} className="label">
            Your email
          </label>
          <input
            id={`${id}-e`}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@company.com"
            className="field"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErr(null);
            }}
            aria-invalid={err ? true : undefined}
            aria-describedby={err ? `${id}-err` : `${id}-why`}
          />
          <p id={`${id}-why`} className="-mt-1 text-[0.9rem] font-semibold">
            {free ? WHY.templateFree : WHY.checkout}
          </p>
        </>
      ) : null}
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] h-5 w-5 shrink-0 accent-[#1a0b4b]" />
        <span>{WORDING.newsletterTick}</span>
      </label>
      {!free ? <CouponField items={[{ kind: "template", slug }]} value={coupon} onChange={(c) => setCoupon(c)} /> : null}
      <Turnstile ref={ts} />
      <button type="submit" className="btn btn-main w-full" disabled={busy}>
        {busy ? (free ? "Preparing…" : "Opening checkout…") : free ? "Download" : "Buy now"}
      </button>
      {err ? (
        <p id={`${id}-err`} role="alert" className="text-[0.95rem] font-bold text-[#b3320b]">
          {err}
        </p>
      ) : null}
      <p className="text-[0.9rem] font-semibold">
        {free ? (
          <>Free. The download starts right away.</>
        ) : (
          <>
            Secure payment by Razorpay (UPI, cards, netbanking).{" "}
            <Link href="/refunds" className="link">
              No refunds on digital downloads
            </Link>
            .
          </>
        )}
      </p>
    </form>
  );
}
