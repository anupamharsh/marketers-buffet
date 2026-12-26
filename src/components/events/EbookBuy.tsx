"use client";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { CouponField } from "@/components/forms/CouponField";
import { Icon } from "@/components/ui/Icon";
import { checkout, type DownloadLink } from "@/lib/checkout";
import { getUtms, track } from "@/lib/analytics";
import { WHY, WORDING } from "@/lib/sources";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Get it (free, with an email) or Buy now (checkout). The file comes with the buyer's email on it. */
export function EbookBuy({ slug, title, price }: { slug: string; title: string; price: number | null }) {
  const id = useId();
  const { session, api } = useAuth();
  const ts = useRef<TurnstileHandle>(null);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [links, setLinks] = useState<DownloadLink[] | null>(null);
  const free = price === null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!session && !EMAIL_RE.test(email.trim())) return setErr("That email doesn't look right. Check for typos?");
    setBusy(true);
    try {
      if (free) {
        const r = await api("/api/ebooks/download", { method: "POST", body: JSON.stringify({ slug, email: email.trim(), consent, page: window.location.pathname, utm: getUtms(), token: await ts.current?.wait() }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "Something broke on our end. Try again in a moment.");
        setLinks(d.links);
      } else {
        const r = await checkout({ api, items: [{ kind: "ebook", slug }], email: email.trim(), consent, coupon, token: await ts.current?.wait() });
        setLinks(r.links);
        track({ event: "purchase", items: slug, value: r.amount });
      }
    } catch (x) {
      setErr((x as Error).message);
      ts.current?.reset();
    } finally {
      setBusy(false);
    }
  }
  if (links)
    return (
      <div role="status">
        <p className="flex items-center gap-2.5 font-extrabold">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-mint">
            <Icon name="check" size={15} />
          </span>
          {free ? "Here it is." : "Paid. It's yours."}
        </p>
        <ul className="mt-4 grid gap-2">
          {links.map((l) => (
            <li key={l.url}>
              <a href={l.url} className="btn btn-main w-full justify-between">
                {l.label} <Icon name="download" size={16} />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[0.9rem] font-semibold">
          The link works for 30 minutes. Download again any time from{" "}
          <Link href={session ? "/account?tab=purchases" : "/signin?next=/account"} className="link">
            your account
          </Link>{" "}
          with the same email.
        </p>
      </div>
    );
  return (
    <form onSubmit={submit} noValidate className="grid gap-3" aria-label={`Get ${title}`}>
      {!session ? (
        <>
          <label htmlFor={`${id}-e`} className="label">
            Your email
          </label>
          <input id={`${id}-e`} type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={`${id}-why`} />
          <p id={`${id}-why`} className="-mt-1 text-[0.9rem] font-semibold">
            {free ? WHY.templateFree : WHY.checkout}
          </p>
        </>
      ) : null}
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] h-5 w-5 shrink-0 accent-[#1a0b4b]" />
        <span>{WORDING.newsletterTick}</span>
      </label>
      {!free ? <CouponField items={[{ kind: "ebook", slug }]} value={coupon} onChange={(c) => setCoupon(c)} /> : null}
      <Turnstile ref={ts} />
      <button type="submit" className="btn btn-main w-full" disabled={busy}>
        {busy ? "One moment…" : free ? "Get it" : "Buy now"}
      </button>
      {err ? (
        <p role="alert" className="text-[0.95rem] font-bold text-[#b3320b]">
          {err}
        </p>
      ) : null}
      {!free ? (
        <p className="text-[0.85rem] font-semibold">
          Secure payment by Razorpay.{" "}
          <Link href="/refunds" className="link">
            No refunds on digital downloads
          </Link>
          .
        </p>
      ) : null}
    </form>
  );
}
