"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatDate, formatPrice } from "@/lib/text";
import { toast } from "@/components/ui/Toaster";

type Inv = {
  invoice_no: string | null;
  amount: number;
  discount: number;
  coupon: string | null;
  bill: { name?: string; gstin?: string; address?: string } | null;
  tax: { rate: number; taxable: number; cgst?: number; sgst?: number; igst?: number } | null;
  paid_at: string | null;
  status: string;
  email: string | null;
  items: { kind: string; slug: string; name: string; amount: number }[];
  business: { name: string; address: string; gstin: string; sac: string };
};

/** The invoice for one order: details on screen, the PDF, and GST details for a business claim. */
export function Receipt() {
  const { session, ready, api } = useAuth();
  const [order, setOrder] = useState("");
  const [inv, setInv] = useState<Inv | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [bill, setBill] = useState({ name: "", gstin: "", address: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => setOrder(new URLSearchParams(window.location.search).get("order") ?? ""), []);
  const load = useCallback(() => {
    if (!session || !order) return;
    api(`/api/me/invoice?order=${encodeURIComponent(order)}&json=1`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "Couldn't load the invoice.");
        setInv(d);
        setBill({ name: d.bill?.name ?? "", gstin: d.bill?.gstin ?? "", address: d.bill?.address ?? "" });
      })
      .catch((e) => setErr((e as Error).message));
  }, [session, order, api]);
  useEffect(load, [load]);

  async function pdf() {
    const r = await api(`/api/me/invoice?order=${encodeURIComponent(order)}`);
    if (!r.ok) return toast("Couldn't make the PDF. Try again.");
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `invoice-${order}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function saveBill() {
    setBusy(true);
    try {
      const r = await api("/api/me/invoice", { method: "POST", body: JSON.stringify({ order, ...bill }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Couldn't save that.");
      toast("Saved. The invoice now shows these details.");
      load();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (ready && !session)
    return (
      <p>
        <Link href="/signin?next=/account?tab=purchases" className="link">
          Sign in
        </Link>{" "}
        to see your invoice.
      </p>
    );
  if (err) return <p>{err}</p>;
  if (!inv) return <p>Loading…</p>;
  const t = inv.tax;
  return (
    <div className="mx-auto max-w-[720px]">
      <div className="mb-4 flex flex-wrap justify-between gap-3 print:hidden">
        <Link href="/account?tab=purchases" className="link">
          ← Back to purchases
        </Link>
        <span className="flex gap-2">
          <button type="button" className="btn btn-second btn-sm" onClick={() => window.print()}>
            Print
          </button>
          <button type="button" className="btn btn-main btn-sm" onClick={pdf}>
            Download PDF
          </button>
        </span>
      </div>
      <article className="rounded-[20px] border border-indigo/14 bg-white p-6 sm:p-10 print:border-0 print:p-0">
        <div className="flex flex-wrap justify-between gap-4">
          <div>
            <p className="h3">{t ? "Tax invoice" : "Receipt"}</p>
            <p className="mt-1 text-sm">No. {inv.invoice_no ?? order}</p>
            <p className="text-sm">{inv.paid_at ? `Paid ${formatDate(inv.paid_at)}` : ""}</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-extrabold">{inv.business.name}</p>
            {inv.business.address ? <p className="whitespace-pre-line">{inv.business.address}</p> : <p>marketersbuffet.com</p>}
            {inv.business.gstin ? <p>GSTIN {inv.business.gstin}</p> : null}
          </div>
        </div>
        <div className="mt-8 text-sm">
          <p className="label">Billed to</p>
          {inv.bill?.name ? <p className="mt-1">{inv.bill.name}</p> : null}
          {inv.bill?.address ? <p>{inv.bill.address}</p> : null}
          {inv.bill?.gstin ? <p>GSTIN {inv.bill.gstin}</p> : null}
          <p>{inv.email}</p>
        </div>
        <table className="mt-8 w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-indigo/14 text-sm">
              <th className="py-2 font-extrabold">Item</th>
              {t ? <th className="py-2 font-extrabold">SAC</th> : null}
              <th className="py-2 text-right font-extrabold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((l) => (
              <tr key={`${l.kind}-${l.slug}`} className="border-b border-indigo/10">
                <td className="py-3">{l.name}</td>
                {t ? <td className="py-3">{inv.business.sac}</td> : null}
                <td className="py-3 text-right">{formatPrice(l.amount / 100)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="text-sm">
            {inv.discount ? (
              <tr>
                <td className="py-2" colSpan={t ? 2 : 1}>
                  Discount{inv.coupon ? ` (code ${inv.coupon})` : ""}
                </td>
                <td className="py-2 text-right">−{formatPrice(inv.discount / 100)}</td>
              </tr>
            ) : null}
            {t ? (
              <>
                <tr>
                  <td className="py-1" colSpan={2}>
                    Taxable value
                  </td>
                  <td className="py-1 text-right">{formatPrice(t.taxable / 100)}</td>
                </tr>
                {t.igst !== undefined ? (
                  <tr>
                    <td className="py-1" colSpan={2}>
                      IGST {t.rate}%
                    </td>
                    <td className="py-1 text-right">{formatPrice(t.igst / 100)}</td>
                  </tr>
                ) : (
                  <>
                    <tr>
                      <td className="py-1" colSpan={2}>
                        CGST {t.rate / 2}%
                      </td>
                      <td className="py-1 text-right">{formatPrice((t.cgst ?? 0) / 100)}</td>
                    </tr>
                    <tr>
                      <td className="py-1" colSpan={2}>
                        SGST {t.rate / 2}%
                      </td>
                      <td className="py-1 text-right">{formatPrice((t.sgst ?? 0) / 100)}</td>
                    </tr>
                  </>
                )}
              </>
            ) : null}
            <tr className="text-base">
              <td className="py-3 font-extrabold" colSpan={t ? 2 : 1}>
                {inv.status === "refunded" ? "Total (refunded)" : "Total paid"}
              </td>
              <td className="py-3 text-right font-extrabold">{formatPrice(inv.amount / 100)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="mt-8 text-sm">Paid online through Razorpay. {t ? "Prices include GST." : "No GST charged."} Digital goods: no refunds once downloaded, except for a broken or wrong file.</p>
      </article>
      <section className="mt-6 rounded-[20px] border border-indigo/14 bg-white p-6 print:hidden" aria-labelledby="bill-h">
        <h2 id="bill-h" className="h4">
          Business details on the invoice
        </h2>
        <p className="mt-1 text-sm">Optional. Add them to claim GST or expense it at work.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">
            Business name
            <input className="field" value={bill.name} maxLength={120} onChange={(e) => setBill({ ...bill, name: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            GSTIN
            <input className="field uppercase" value={bill.gstin} maxLength={15} placeholder="29ABCDE1234F1Z5" onChange={(e) => setBill({ ...bill, gstin: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-bold sm:col-span-2">
            Address
            <input className="field" value={bill.address} maxLength={300} onChange={(e) => setBill({ ...bill, address: e.target.value })} />
          </label>
        </div>
        <button type="button" className="btn btn-main btn-sm mt-4" disabled={busy} onClick={saveBill}>
          {busy ? "Saving…" : "Save details"}
        </button>
      </section>
    </div>
  );
}
