import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { q } from "./db";
import { sendEmail } from "./brevo";
import { itemsOfOrder } from "./shop";
import { BUNDLE_PERCENT, rupees } from "@/lib/pricing";
import { remember } from "./people";
import { WORDING, type SourceCode } from "@/lib/sources";

const auth = () => "Basic " + Buffer.from(`${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");

/** Creates a Razorpay order. The amount always comes from the server, never the browser. */
export async function createOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: auth(), "content-type": "application/json" },
    body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: receipt.slice(0, 40), notes }),
  });
  if (!res.ok) throw new Error(`Razorpay order failed: ${res.status}`);
  return (await res.json()) as { id: string; amount: number; currency: string };
}

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout success signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "").update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC_SHA256(raw body, webhook secret). */
export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

/**
 * Marks an order paid (idempotent: the checkout callback and the webhook can
 * both arrive) and emails the buyer once a sender is configured.
 */
export async function markPaid(orderId: string, paymentId: string) {
  const rows = await q<{
    template_slug: string | null;
    email: string | null;
    emailed: boolean;
    amount: number;
    discount: number;
    user_id: string | null;
    newsletter: boolean;
    page: string | null;
    utm: unknown;
  }>(
    `update mb.orders set status = 'paid', razorpay_payment_id = $2, paid_at = coalesce(paid_at, now())
     where razorpay_order_id = $1 and status in ('created','failed','paid')
     returning template_slug, email, emailed, amount, discount, user_id, newsletter, page, utm`,
    [orderId, paymentId],
  );
  const o = rows[0];
  if (o?.email) {
    // Source label, once per order and kind (the callback and the webhook both land here).
    const items = await itemsOfOrder(orderId);
    const byKind = new Map<SourceCode, string[]>();
    for (const i of items) {
      const s: SourceCode = i.kind === "sticker_pack" ? "sticker_purchase" : "template_purchase";
      byKind.set(s, [...(byKind.get(s) ?? []), i.slug]);
    }
    for (const [source, slugs] of byKind) {
      // A label problem must never block a paid order or its receipt.
      await remember({ email: o.email, source, consent: o.newsletter, wording: WORDING.newsletterTick, page: o.page, item: slugs.join(", "), utm: o.utm, userId: o.user_id, ref: orderId }).catch((e) =>
        console.error("email label failed", orderId, (e as Error).message),
      );
    }
  }
  if (o && o.email && !o.emailed) {
    const items = await itemsOfOrder(orderId);
    const site = process.env.NEXT_PUBLIC_SITE_URL || "";
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const list = items.map((i) => `<li>${esc(i.name)}: ${rupees(i.amount)}</li>`).join("");
    const subject = items.length === 1 ? `Your download: ${items[0].name}` : `Your downloads: ${items.length} items`;
    const sent = await sendEmail(
      o.email,
      subject,
      `<p>Thanks for your order.</p>
       <ul>${list}</ul>
       ${o.discount ? `<p>All ${items.length} packs together: ${BUNDLE_PERCENT}% off (−${rupees(o.discount)}).</p>` : ""}
       <p>Total paid: ${rupees(o.amount)}.</p>
       <p>Download any time from your account: <a href="${site}/account?tab=purchases">${site}/account</a> (sign in with this email). Each link you get there works for 30 minutes, and you can get a fresh one whenever you need it.</p>
       <p>Receipt: order ${orderId}, payment ${paymentId}. Business: Marketers Buffet.</p>
       <p>These are digital downloads, so there are no refunds once downloaded. If a file is broken, reply to this email and we'll fix it.</p>`,
    );
    if (sent) await q("update mb.orders set emailed = true where razorpay_order_id = $1", [orderId]);
  }
  return o ?? null;
}
