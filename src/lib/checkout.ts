"use client";

/**
 * Browser side of a purchase, shared by templates and sticker packs.
 * 1. The server prices the items and creates the gateway order.
 * 2. The gateway's own payment window opens.
 * 3. The server verifies the payment signature and returns signed download links.
 * All gateway-specific code is in this file and src/lib/server/razorpay.ts.
 */
export type CheckoutItem = { kind: "template" | "sticker_pack" | "masterclass" | "ebook"; slug: string };
export type DownloadLink = { label: string; url: string };
type Api = (path: string, init?: RequestInit) => Promise<Response>;

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    document.body.appendChild(s);
  });
}

import { getUtms } from "@/lib/analytics";

/** `consent`: the newsletter tick box at checkout (starts empty). Receipts go out either way. */
export async function checkout({ api, items, email, consent = false, token, coupon }: { api: Api; items: CheckoutItem[]; email: string; consent?: boolean; token?: string; coupon?: string }): Promise<{ links: DownloadLink[]; amount: number }> {
  const body = { items, email, consent, coupon: coupon || undefined, page: window.location.pathname, utm: getUtms(), token };
  const [, r] = await Promise.all([loadRazorpay(), api("/api/checkout/order", { method: "POST", body: JSON.stringify(body) })]);
  const o = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(o.message || "Something broke on our end. Try again in a moment.");
  // A code that makes it free: no payment window.
  if (o.free) return { links: o.links ?? [], amount: 0 };
  const links = await new Promise<DownloadLink[]>((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: o.keyId,
      order_id: o.orderId,
      amount: o.amount,
      currency: o.currency,
      name: "Marketers Buffet",
      description: o.name,
      prefill: { email: o.email },
      theme: { color: "#1A0B4B" },
      modal: { ondismiss: () => reject(new Error("Payment cancelled. Nothing was charged.")) },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        try {
          const v = await fetch("/api/checkout/verify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ orderId: resp.razorpay_order_id, paymentId: resp.razorpay_payment_id, signature: resp.razorpay_signature }),
          });
          const d = await v.json().catch(() => ({}));
          if (!v.ok) throw new Error(d.message || "We couldn't confirm that payment. If money left your account, email us.");
          resolve(d.links ?? []);
        } catch (x) {
          reject(x);
        }
      },
    });
    rzp.on("payment.failed", () => reject(new Error("The payment didn't go through. Nothing was charged. Try again or use another method.")));
    rzp.open();
  });
  return { links, amount: o.amount / 100 };
}

/** Prices the cart with a coupon code, without making an order (the "Apply" button). */
export async function priceWithCoupon(api: Api, items: CheckoutItem[], coupon: string): Promise<{ subtotal: number; discount: number; total: number; coupon: string | null }> {
  const r = await api("/api/checkout/order", { method: "POST", body: JSON.stringify({ items, coupon, check: true }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || "That code didn't work.");
  return d;
}
