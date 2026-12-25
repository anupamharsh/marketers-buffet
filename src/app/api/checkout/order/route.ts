import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { guard, isEmail, readJson, error } from "@/lib/server/security";
import { getUser } from "@/lib/server/auth";
import { createOrder } from "@/lib/server/razorpay";
import { priceItems, totals } from "@/lib/server/shop";
import { cleanPage, cleanUtm } from "@/lib/server/people";

/**
 * Step 1 of a purchase: price the cart on the server and create the gateway order.
 * Body: { items: [{ kind: "template" | "sticker_pack", slug }], email?, consent?, page?, utm?, token }
 * The newsletter tick, page and campaign details wait on the order; the email gets its
 * source label when the payment arrives (markPaid), so unpaid carts are not counted.
 * (the older { slug } body for a single template still works).
 */
export async function POST(req: Request) {
  const b = await readJson<{ items?: unknown; slug?: unknown; email?: unknown; consent?: unknown; page?: unknown; utm?: unknown; token?: unknown }>(req);
  if (!b) return error(400, "invalid", "Bad request");
  const items = await priceItems(Array.isArray(b.items) ? b.items : typeof b.slug === "string" ? [{ kind: "template", slug: b.slug }] : null);
  if (!items) return error(404, "not_found", "Something in your cart isn't for sale any more. Refresh and try again.");
  if (!process.env.RAZORPAY_KEY_SECRET) return error(503, "not_configured", "Payments aren't switched on yet.");
  const user = await getUser(req);
  const email = user?.email ?? (isEmail(b.email) ? b.email.trim().toLowerCase() : null);
  if (!email) return error(422, "invalid_email", "Add your email so we can send your receipt and download.");
  const blocked = await guard(req, "checkout", b.token);
  if (blocked) return blocked;

  const { total: amount, discount } = totals(items);
  const first = items[0];
  const order = await createOrder(amount, `${first.slug}-${Date.now()}`, { items: items.map((i) => `${i.kind}:${i.slug}`).join(",").slice(0, 250), discount: String(discount) });
  const single = items.length === 1 && first.kind === "template" ? first.slug : null;
  const rows = await q<{ id: string }>(
    `insert into mb.orders (razorpay_order_id, template_slug, amount, discount, currency, email, user_id, newsletter, page, utm)
     values ($1,$2,$3,$4,'INR',$5,$6,$7,$8,$9::jsonb) returning id`,
    [order.id, single, amount, discount, email, user?.id ?? null, b.consent === true, cleanPage(b.page), cleanUtm(b.utm) ? JSON.stringify(cleanUtm(b.utm)) : null],
  );
  for (const i of items) {
    await q("insert into mb.order_items (order_id, kind, slug, name, amount) values ($1,$2,$3,$4,$5)", [rows[0].id, i.kind, i.slug, i.name, i.amount]);
  }
  const name = discount ? `All ${items.length} sticker packs` : items.length === 1 ? first.name : `${items.length} items`;
  return NextResponse.json({ ok: true, orderId: order.id, amount, currency: "INR", keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID, email, name });
}
