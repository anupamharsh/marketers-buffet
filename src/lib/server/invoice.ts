import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { q } from "./db";
import { itemsOfOrder } from "./shop";

/*
 * Invoices (round 1 functional spec: "GST invoice PDF auto-generated and emailed; billing
 * GSTIN optional"). With BUSINESS_GSTIN set, prices include GST and the invoice shows the
 * tax (CGST + SGST in the same state, IGST otherwise). Without it, the PDF is a receipt
 * with no tax lines, because GST can only be shown once the business is registered.
 *
 * Settings (environment): BUSINESS_NAME, BUSINESS_ADDRESS, BUSINESS_GSTIN, GST_RATE (18),
 * SAC_CODE (998431), INVOICE_PREFIX (MB).
 */

export type Bill = { name?: string; gstin?: string; address?: string; state?: string };
export type Tax = { rate: number; taxable: number; cgst?: number; sgst?: number; igst?: number };

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const isGstin = (v: string) => GSTIN_RE.test(v);

export function cleanBill(o: Record<string, unknown>): Bill {
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
  const gstin = s(o.gstin, 15).toUpperCase();
  if (gstin && !isGstin(gstin)) throw new Error("That GSTIN doesn't look right. It has 15 characters, like 29ABCDE1234F1Z5.");
  const out: Bill = {};
  if (s(o.name, 120)) out.name = s(o.name, 120);
  if (gstin) out.gstin = gstin;
  if (s(o.address, 300)) out.address = s(o.address, 300);
  if (s(o.state, 40)) out.state = s(o.state, 40);
  return out;
}

export const business = () => ({
  name: process.env.BUSINESS_NAME || "Marketers Buffet",
  address: process.env.BUSINESS_ADDRESS || "",
  gstin: (process.env.BUSINESS_GSTIN || "").toUpperCase(),
  rate: Number(process.env.GST_RATE || 18),
  sac: process.env.SAC_CODE || "998431",
});

/** GST inside a price (paise). Null when the business has no GSTIN yet. */
export function taxOf(total: number, bill?: Bill | null): Tax | null {
  const b = business();
  if (!isGstin(b.gstin) || !(b.rate > 0)) return null;
  const taxable = Math.round((total * 100) / (100 + b.rate));
  const gst = total - taxable;
  const other = bill?.gstin ? bill.gstin.slice(0, 2) !== b.gstin.slice(0, 2) : false;
  return other ? { rate: b.rate, taxable, igst: gst } : { rate: b.rate, taxable, cgst: Math.floor(gst / 2), sgst: gst - Math.floor(gst / 2) };
}

/** Financial year label, April to March: 2026-27. */
const fy = (d: Date) => {
  const ist = new Date(d.getTime() + 5.5 * 3600_000);
  const y = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
};

/** Gives a paid order its invoice number and tax lines, once. */
export async function numberInvoice(orderId: string) {
  const rows = await q<{ invoice_no: string | null; amount: number; bill: Bill | null; paid_at: string | null }>("select invoice_no, amount, bill, paid_at from mb.orders where razorpay_order_id = $1", [orderId]);
  const o = rows[0];
  if (!o || o.invoice_no) return o?.invoice_no ?? null;
  const [n] = await q<{ n: string }>("select nextval('mb.invoice_seq')::text as n");
  const no = `${process.env.INVOICE_PREFIX || "MB"}/${fy(o.paid_at ? new Date(o.paid_at) : new Date())}/${n.n.padStart(4, "0")}`;
  const tax = taxOf(o.amount, o.bill);
  await q("update mb.orders set invoice_no = coalesce(invoice_no, $2), tax = $3 where razorpay_order_id = $1", [orderId, no, tax ? JSON.stringify(tax) : null]);
  return no;
}

/** Billing details added later (before the invoice is used for a claim). */
export async function setBill(orderId: string, bill: Bill) {
  const rows = await q<{ amount: number }>("update mb.orders set bill = $2 where razorpay_order_id = $1 and status = 'paid' returning amount", [orderId, JSON.stringify(bill)]);
  if (!rows[0]) return false;
  const tax = taxOf(rows[0].amount, bill);
  await q("update mb.orders set tax = $2 where razorpay_order_id = $1", [orderId, tax ? JSON.stringify(tax) : null]);
  return true;
}

const rs = (paise: number) => `Rs. ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The invoice (or receipt) as a PDF. Standard fonts only: "Rs." instead of the rupee sign. */
export async function invoicePdf(orderId: string): Promise<Uint8Array | null> {
  const rows = await q<{ invoice_no: string | null; amount: number; discount: number; coupon: string | null; email: string | null; bill: Bill | null; tax: Tax | null; paid_at: string | null; razorpay_payment_id: string | null; status: string }>(
    "select invoice_no, amount, discount, coupon, email, bill, tax, paid_at, razorpay_payment_id, status from mb.orders where razorpay_order_id = $1",
    [orderId],
  );
  const o = rows[0];
  if (!o || (o.status !== "paid" && o.status !== "refunded")) return null;
  const no = o.invoice_no ?? (await numberInvoice(orderId));
  const items = await itemsOfOrder(orderId);
  const b = business();
  const tax = o.tax;
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.04, 0.29);
  // WinAnsi only: drop anything the standard font can't draw.
  const safe = (s: string) => s.replace(/₹/g, "Rs.").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
  let y = 790;
  const text = (s: string, x: number, size = 10, f = font) => page.drawText(safe(s), { x, y, size, font: f, color: ink });
  const right = (s: string, xr: number, size = 10, f = font) => page.drawText(safe(s), { x: xr - f.widthOfTextAtSize(safe(s), size), y, size, font: f, color: ink });
  text(tax ? "TAX INVOICE" : "RECEIPT", 50, 18, bold);
  right(b.name, 545, 12, bold);
  y -= 18;
  text(`No. ${no ?? orderId}`, 50);
  if (b.address) for (const line of b.address.split(/\n|, (?=\S)/).slice(0, 3)) {
    right(line, 545, 9);
    y -= 12;
  }
  else y -= 12;
  text(`Date: ${o.paid_at ? new Date(o.paid_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" }) : ""}`, 50);
  if (b.gstin && tax) right(`GSTIN ${b.gstin}`, 545, 9);
  y -= 30;
  text("Billed to", 50, 9, bold);
  y -= 14;
  for (const line of [o.bill?.name, o.bill?.address, o.bill?.gstin ? `GSTIN ${o.bill.gstin}` : "", o.email].filter(Boolean) as string[]) {
    text(line.slice(0, 90), 50);
    y -= 13;
  }
  y -= 18;
  page.drawLine({ start: { x: 50, y: y + 12 }, end: { x: 545, y: y + 12 }, thickness: 0.8, color: ink });
  text("Item", 50, 9, bold);
  if (tax) text("SAC", 360, 9, bold);
  right("Amount", 545, 9, bold);
  y -= 18;
  for (const i of items) {
    text(i.name.slice(0, 60), 50);
    if (tax) text(b.sac, 360);
    right(rs(i.amount), 545);
    y -= 16;
  }
  if (o.discount) {
    text(o.coupon ? `Discount (code ${o.coupon})` : "Discount", 50);
    right(`- ${rs(o.discount)}`, 545);
    y -= 16;
  }
  page.drawLine({ start: { x: 300, y: y + 10 }, end: { x: 545, y: y + 10 }, thickness: 0.5, color: ink });
  y -= 6;
  if (tax) {
    const rows: [string, number][] = [["Taxable value", tax.taxable]];
    if (tax.igst !== undefined) rows.push([`IGST ${tax.rate}%`, tax.igst]);
    else rows.push([`CGST ${tax.rate / 2}%`, tax.cgst ?? 0], [`SGST ${tax.rate / 2}%`, tax.sgst ?? 0]);
    for (const [l, v] of rows) {
      text(l, 300);
      right(rs(v), 545);
      y -= 15;
    }
  }
  text(o.status === "refunded" ? "Total (refunded)" : "Total paid", 300, 11, bold);
  right(rs(o.amount), 545, 11, bold);
  y -= 40;
  text(`Paid online through Razorpay${o.razorpay_payment_id ? `, payment ${o.razorpay_payment_id}` : ""}. Order ${orderId}.`, 50, 9);
  y -= 13;
  text(tax ? "Prices include GST." : "No GST charged.", 50, 9);
  y -= 13;
  text("Digital goods: no refunds once downloaded, except for a broken or wrong file.", 50, 9);
  return doc.save();
}
