"use client";
/* eslint-disable @next/next/no-img-element */
import { CouponField } from "@/components/forms/CouponField";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { Icon } from "@/components/ui/Icon";
import { cart, OPEN_CART, useCart } from "@/lib/cart";
import { checkout, type DownloadLink } from "@/lib/checkout";
import { track } from "@/lib/analytics";
import { STICKER_PACKS } from "@/content/stickers";
import { BUNDLE_PERCENT, PACK_COUNT, bundleDiscount, rupees } from "@/lib/pricing";
import { getPack } from "./data";
import { WHY, WORDING } from "@/lib/sources";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Cart and checkout for sticker packs. Plain on purpose (handoff: keep checkout
 * plain, no stickers or jokes). Several packs go in one order to keep gateway
 * fees down. The no-refund rule is shown before payment.
 */
export function CartPanel() {
  const id = useId();
  const lines = useCart();
  const { session, api } = useAuth();
  const ts = useRef<TurnstileHandle>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<DownloadLink[] | null>(null);
  const [coupon, setCoupon] = useState("");

  useEffect(() => {
    const on = () => {
      setOpen(true);
      setErr(null);
    };
    window.addEventListener(OPEN_CART, on);
    return () => window.removeEventListener(OPEN_CART, on);
  }, []);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy]);

  const packs = lines.map((l) => getPack(l.slug)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const subtotal = packs.reduce((n, p) => n + p.price * 100, 0);
  const discount = bundleDiscount(
    packs.map((p) => p.slug),
    subtotal,
  );
  const total = subtotal - discount;
  const missing = STICKER_PACKS.filter((p) => !lines.some((l) => l.slug === p.slug));

  async function pay(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!session && !EMAIL_RE.test(email.trim())) return setErr("That email doesn't look right. Check for typos?");
    setBusy(true);
    try {
      const r = await checkout({ api, items: lines, email: email.trim(), consent, coupon, token: await ts.current?.wait() });
      track({ event: "purchase", items: lines.map((l) => l.slug).join(","), value: r.amount });
      cart.clear();
      setDone(r.links);
    } catch (x) {
      setErr((x as Error).message);
      ts.current?.reset();
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  return (
    <div data-checkout className="fixed inset-0 z-[140] flex justify-end" role="presentation">
      <button type="button" aria-label="Close cart" tabIndex={-1} className="absolute inset-0 cursor-default bg-indigo/50" onClick={() => !busy && setOpen(false)} />
      <div role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} className="on-offwhite relative flex h-full w-full max-w-[460px] flex-col overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-indigo/14 px-6 py-5">
          <h2 id={`${id}-t`} className="h3">
            {done ? "It's yours." : "Your cart"}
          </h2>
          <button ref={closeBtn} type="button" onClick={() => setOpen(false)} disabled={busy} className="grid size-11 place-items-center rounded-full bg-white shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" aria-label="Close cart">
            <Icon name="x" size={20} />
          </button>
        </div>

        {done ? (
          <div role="status" className="grid gap-4 px-6 py-6">
            <p>Paid. Download your files below. We&apos;ve emailed you too.</p>
            <ul className="grid gap-2">
              {done.map((l) => (
                <li key={l.url}>
                  <a href={l.url} className="btn btn-main w-full justify-between">
                    {l.label} <Icon name="arrow-right" size={16} />
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-[0.9rem] font-semibold">
              These links work for 30 minutes.{" "}
              {session ? (
                <>
                  Download again any time from{" "}
                  <Link href="/account?tab=purchases" className="link">
                    My purchases
                  </Link>
                  .
                </>
              ) : (
                <>
                  To download again later,{" "}
                  <Link href="/signin?next=/account%3Ftab%3Dpurchases" className="link">
                    sign in
                  </Link>{" "}
                  with the same email.
                </>
              )}
            </p>
          </div>
        ) : packs.length === 0 ? (
          <div className="grid gap-4 px-6 py-6">
            <p>Your cart is empty.</p>
            <Link href="/stickers" onClick={() => setOpen(false)} className="btn btn-main justify-self-start">
              See all sticker packs
            </Link>
          </div>
        ) : (
          <form onSubmit={pay} noValidate className="grid gap-5 px-6 py-6">
            <ul className="grid gap-2">
              {packs.map((p) => (
                <li key={p.slug} className="flex items-center gap-3 rounded-[18px] bg-white p-3 shadow-[inset_0_0_0_2px_rgb(26_11_75/0.12)]">
                  <img src={p.free[0].src} alt="" width={48} height={48} className="h-12 w-12 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold leading-tight">{p.name}</span>
                    <span className="block text-[0.9rem]">14 stickers · ₹{p.price}</span>
                  </span>
                  <button type="button" disabled={busy} onClick={() => cart.remove({ kind: "sticker_pack", slug: p.slug })} className="link text-[0.9rem]" aria-label={`Remove ${p.name} from the cart`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            {missing.length ? (
              <div className="grid gap-2">
                <p className="text-[0.95rem]">
                  All {PACK_COUNT} packs together are {BUNDLE_PERCENT}% off.
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <button type="button" disabled={busy} onClick={() => cart.addMany(missing.map((p) => ({ kind: "sticker_pack", slug: p.slug })))} className="link text-[0.95rem]">
                    Add the other {missing.length}
                  </button>
                  <Link href="/stickers" onClick={() => setOpen(false)} className="link text-[0.95rem]">
                    Pick one more pack
                  </Link>
                </div>
              </div>
            ) : null}
            <div className="grid gap-1 border-t border-indigo/14 pt-4">
              {discount ? (
                <>
                  <p className="flex items-baseline justify-between text-[0.95rem]">
                    <span>{packs.length} packs</span>
                    <span>{rupees(subtotal)}</span>
                  </p>
                  <p className="flex items-baseline justify-between text-[0.95rem] font-extrabold">
                    <span>All {PACK_COUNT} together: {BUNDLE_PERCENT}% off</span>
                    <span>−{rupees(discount)}</span>
                  </p>
                </>
              ) : null}
              <p className="flex items-baseline justify-between">
                <span className="h4">Total</span>
                <span className="h3">{rupees(total)}</span>
              </p>
            </div>
            {!session ? (
              <label className="grid gap-1.5">
                <span className="label">Your email</span>
                <input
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
                />
                <span className="text-[0.9rem] font-semibold">{WHY.checkout}</span>
              </label>
            ) : null}
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem]">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] h-5 w-5 shrink-0 accent-[#1a0b4b]" />
              <span>{WORDING.newsletterTick}</span>
            </label>
            {lines.length ? <CouponField items={lines} value={coupon} onChange={(c) => setCoupon(c)} /> : null}
            <Turnstile ref={ts} />
            <p className="text-[0.9rem] font-semibold">
              Digital download. Nothing is posted to you. No refunds once downloaded (
              <Link href="/refunds" className="link">
                refund policy
              </Link>
              ).
            </p>
            <button type="submit" className="btn btn-main w-full" disabled={busy}>
              {busy ? "Opening payment…" : `Pay ${rupees(total)}`}
            </button>
            {err ? (
              <p role="alert" className="text-[0.95rem] font-bold text-[#b3320b]">
                {err}
              </p>
            ) : null}
          </form>
        )}
      </div>
    </div>
  );
}

/** Small cart pill for the shop header. Hidden while the cart is empty. */
export function CartButton() {
  const lines = useCart();
  if (!lines.length) return null;
  return (
    <button type="button" onClick={cart.open} className="btn btn-second btn-sm">
      <Icon name="shopping-bag" size={18} /> Cart · {lines.length}
    </button>
  );
}
