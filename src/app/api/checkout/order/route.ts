import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { guard, isEmail, readJson, error } from "@/lib/server/security";
import { getUser } from "@/lib/server/auth";
import { createOrder, markPaid } from "@/lib/server/razorpay";
import { itemsOfOrder, linksFor, priceItems, totals } from "@/lib/server/shop";
import { applyCoupon } from "@/lib/server/coupons";
import { cleanPage, cleanUtm } from "@/lib/server/people";

/**
 * Step 1 of a purchase: price the cart on the server and create the gateway order.
 * Body: { items: [{ kind, slug }], email?, consent?, coupon?, page?, utm?, token, check? }
 *   check: true only prices the cart with the coupon (for the "Apply" button); no order.
 * The newsletter tick, page and campaign details wait on the order; the email gets its
 * source label when the payment arrives (markPaid), so unpaid carts are not counted.
 * Masterclass seats need an account (sign in first). A coupon that makes the order free
 * skips the gateway.
 */
export async function POST(req: Request) {
  const b = await readJson<{ items?: unknown; slug?: unknown; email?: unknown; consent?: unknown; coupon?: unknown; page?: unknown; utm?: unknown; token?: unknown; check?: unknown }>(req);
  if (!b) return error(400, "invalid", "Bad request");
  const user = await getUser(req);
  const items = await priceItems(Array.isArray(b.items) ? b.items : typeof b.slug === "string" ? [{ kind: "template", slug: b.slug }] : null, Boolean(user));
  if (!items) return error(404, "not_found", "Something in your cart isn't for sale right now. Refresh and try again.");
  if (items.some((i) => i.kind === "masterclass") && !user) return error(401, "signed_out", "Sign in first, so your seat and join link are saved to your account.");
  const email = user?.email ?? (isEmail(b.email) ? b.email.trim().toLowerCase() : null);

  const first = totals(items);
  const c = await applyCoupon(b.coupon, items, { email, userId: user?.id ?? null }, first.total);
  if (c && "error" in c) return error(422, "coupon", c.error);
  const t = totals(items, c?.off ?? 0);
  if (b.check === true) return NextResponse.json({ ok: true, subtotal: t.subtotal, discount: t.discount, coupon: c?.code ?? null, total: t.total });

  if (!email) return error(422, "invalid_email", "Add your email so we can send your receipt and download.");
  if (!user) {
    const blocked = await guard(req, "checkout", b.token);
    if (blocked) return blocked;
  }
  const free = t.total === 0;
  if (!free && !process.env.RAZORPAY_KEY_SECRET) return error(503, "not_configured", "Payments aren't switched on yet.");
  if (!free && t.total < 100) return error(422, "coupon", "The total after the code is under ₹1, which the payment gateway can't take. Try without the code.");

  const head = items[0];
  const orderId = free ? `free_${randomBytes(9).toString("hex")}` : (await createOrder(t.total, `${head.slug}-${Date.now()}`, { items: items.map((i) => `${i.kind}:${i.slug}`).join(",").slice(0, 250), discount: String(t.discount), coupon: c?.code ?? "" })).id;
  const single = items.length === 1 && head.kind === "template" ? head.slug : null;
  const rows = await q<{ id: string }>(
    `insert into mb.orders (razorpay_order_id, template_slug, amount, discount, coupon, currency, email, user_id, newsletter, page, utm)
     values ($1,$2,$3,$4,$5,'INR',$6,$7,$8,$9,$10::jsonb) returning id`,
    [orderId, single, t.total, t.discount, c?.code ?? null, email, user?.id ?? null, b.consent === true, cleanPage(b.page), cleanUtm(b.utm) ? JSON.stringify(cleanUtm(b.utm)) : null],
  );
  for (const i of items) {
    await q("insert into mb.order_items (order_id, kind, slug, name, amount) values ($1,$2,$3,$4,$5)", [rows[0].id, i.kind, i.slug, i.name, i.amount]);
  }
  if (free) {
    await markPaid(orderId, "coupon");
    return NextResponse.json({ ok: true, free: true, orderId, amount: 0, links: await linksFor(await itemsOfOrder(orderId), email) });
  }
  const packs = items.filter((i) => i.kind === "sticker_pack").length;
  const name = t.discount && packs === items.length && packs > 1 ? `All ${items.length} sticker packs` : items.length === 1 ? head.name : `${items.length} items`;
  return NextResponse.json({ ok: true, orderId, amount: t.total, currency: "INR", keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, email, name });
}
