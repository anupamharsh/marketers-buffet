import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error, readJson } from "@/lib/server/security";
import { business, cleanBill, invoicePdf, setBill, type Bill, type Tax } from "@/lib/server/invoice";
import { itemsOfOrder } from "@/lib/server/shop";

type Row = { invoice_no: string | null; amount: number; discount: number; coupon: string | null; bill: Bill | null; tax: Tax | null; paid_at: string | null; status: string; email: string | null };

async function own(req: Request, order: string) {
  const user = await getUser(req);
  if (!user) return { res: error(401, "signed_out", "Sign in first.") };
  const rows = await q<Row>(
    "select invoice_no, amount, discount, coupon, bill, tax, paid_at, status, email from mb.orders where razorpay_order_id = $1 and status in ('paid','refunded') and (user_id = $2 or lower(email) = lower($3))",
    [order, user.id, user.email ?? ""],
  );
  return rows[0] ? { row: rows[0] } : { res: error(404, "not_found", "That order isn't on this account.") };
}

/** GET ?order=…  the invoice PDF;  &json=1  its details for the receipt page. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const order = u.searchParams.get("order") || "";
  const r = await own(req, order);
  if ("res" in r) return r.res;
  if (u.searchParams.get("json") === "1") {
    const b = business();
    return NextResponse.json({ ok: true, ...r.row, items: await itemsOfOrder(order), business: { name: b.name, address: b.address, gstin: r.row.tax ? b.gstin : "", sac: b.sac } }, { headers: { "cache-control": "no-store" } });
  }
  const pdf = await invoicePdf(order);
  if (!pdf) return error(404, "not_found", "No invoice for that order.");
  return new Response(Buffer.from(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="invoice-${order}.pdf"`, "cache-control": "private, no-store" } });
}

/** POST { order, name?, gstin?, address? }: billing details on the invoice. */
export async function POST(req: Request) {
  const b = await readJson<Record<string, unknown>>(req);
  const order = typeof b?.order === "string" ? b.order : "";
  const r = await own(req, order);
  if ("res" in r) return r.res;
  try {
    await setBill(order, cleanBill(b ?? {}));
  } catch (e) {
    return error(422, "invalid", (e as Error).message);
  }
  return NextResponse.json({ ok: true });
}
