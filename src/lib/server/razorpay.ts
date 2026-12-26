import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { q } from "./db";
import { sendEmail } from "./brevo";
import { itemsOfOrder } from "./shop";
import { rupees } from "@/lib/pricing";
import { countCoupon } from "./coupons";
import { invoicePdf, numberInvoice } from "./invoice";
import { getMasterclass } from "./events";
import { esc, letter, siteUrl } from "./mail";
import { endOf, googleCalendarLink, icsFile, whenIST } from "@/content/events";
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
 * Marks an order paid (idempotent: the checkout callback and the webhook can both
 * arrive). The first time: count the coupon, number the invoice, label the email, and
 * send the receipt with the invoice PDF (and the ticket with a calendar file for a
 * masterclass).
 */
export async function markPaid(orderId: string, paymentId: string) {
  type Row = { template_slug: string | null; email: string | null; emailed: boolean; amount: number; discount: number; coupon: string | null; user_id: string | null; newsletter: boolean; page: string | null; utm: unknown };
  const cols = "template_slug, email, emailed, amount, discount, coupon, user_id, newsletter, page, utm";
  const changed = await q<Row>(
    `update mb.orders set status = 'paid', razorpay_payment_id = $2, paid_at = coalesce(paid_at, now())
     where razorpay_order_id = $1 and status in ('created','failed') returning ${cols}`,
    [orderId, paymentId],
  );
  const first = changed.length > 0;
  const o = changed[0] ?? (await q<Row>(`select ${cols} from mb.orders where razorpay_order_id = $1 and status = 'paid'`, [orderId]))[0];
  if (!o) return null;
  if (first) {
    await countCoupon(o.coupon).catch(() => {});
    await numberInvoice(orderId).catch((e) => console.error("invoice number failed", orderId, (e as Error).message));
  }
  const items = await itemsOfOrder(orderId);
  if (o.email) {
    // Source label, once per order and kind (the callback and the webhook both land here).
    const byKind = new Map<SourceCode, string[]>();
    for (const i of items) {
      const s: SourceCode = i.kind === "sticker_pack" ? "sticker_purchase" : i.kind === "masterclass" ? "masterclass_purchase" : i.kind === "ebook" ? "ebook_purchase" : "template_purchase";
      byKind.set(s, [...(byKind.get(s) ?? []), i.slug]);
    }
    for (const [source, slugs] of byKind) {
      // A label problem must never block a paid order or its receipt.
      await remember({ email: o.email, source, consent: o.newsletter, wording: WORDING.newsletterTick, page: o.page, item: slugs.join(", "), utm: o.utm, userId: o.user_id, ref: orderId }).catch((e) =>
        console.error("email label failed", orderId, (e as Error).message),
      );
    }
  }
  if (o.email && !o.emailed) {
    const site = siteUrl();
    const list = items.map((i) => `<li>${esc(i.name)}: ${rupees(i.amount)}</li>`).join("");
    const classes = (await Promise.all(items.filter((i) => i.kind === "masterclass").map((i) => getMasterclass(i.slug)))).filter((m): m is NonNullable<typeof m> => Boolean(m));
    const subject = classes.length && items.length === 1 ? `Your seat: ${classes[0].title}` : items.length === 1 ? `Your download: ${items[0].name}` : `Your order: ${items.length} items`;
    const pdf = await invoicePdf(orderId).catch(() => null);
    const attachments = [
      ...(pdf ? [{ name: `invoice-${orderId}.pdf`, content: Buffer.from(pdf).toString("base64") }] : []),
      ...classes.filter((m) => Date.now() < endOf(m)).map((m) => ({ name: `${m.slug}.ics`, content: Buffer.from(icsFile(m, site)).toString("base64") })),
    ];
    const seat = classes
      .map((m) =>
        Date.now() < endOf(m)
          ? `<p><strong>${esc(m.title)}</strong>: ${esc(whenIST(m.startsAt))}, ${m.minutes} minutes. The join link appears in <a href="${site}/account?tab=calls">your account</a> 15 minutes before the start, and we'll email you a day before and an hour before. The calendar file is attached. <a href="${googleCalendarLink(m, site)}">Add to Google Calendar</a>.</p>`
          : `<p><strong>${esc(m.title)}</strong>: the recording is in <a href="${site}/account?tab=calls">your account</a>.</p>`,
      )
      .join("");
    const sent = await sendEmail(
      o.email,
      subject,
      letter(
        `<p>Thanks for your order.</p>
         <ul>${list}</ul>
         ${o.discount ? `<p>Discount${o.coupon ? ` (code ${esc(o.coupon)})` : ""}: −${rupees(o.discount)}.</p>` : ""}
         <p>Total paid: ${rupees(o.amount)}.</p>
         ${seat}
         ${items.some((i) => i.kind !== "masterclass") ? `<p>Download any time from your account (sign in with this email). Each link you get there works for 30 minutes, and you can get a fresh one whenever you need it.</p>` : ""}
         <p>${pdf ? "Your invoice is attached." : ""} Order ${esc(orderId)}${paymentId && paymentId !== "coupon" ? `, payment ${esc(paymentId)}` : ""}. Business: Marketers Buffet.</p>
         <p>Digital downloads have no refunds once downloaded. If a file is broken, reply to this email and we'll fix it.</p>`,
        { label: "Open your account", href: `${site}/account?tab=${classes.length ? "calls" : "purchases"}` },
      ),
      { attachments },
    );
    if (sent) {
      await q("update mb.orders set emailed = true where razorpay_order_id = $1", [orderId]);
      for (const m of classes) await q("insert into mb.mc_sent (slug, what, email) values ($1,'ticket',$2) on conflict do nothing", [m.slug, o.email.toLowerCase()]);
    }
  }
  return o;
}
