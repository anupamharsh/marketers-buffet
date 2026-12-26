"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatDate, formatPrice } from "@/lib/text";
import type { Me } from "./Account";

/** A printable invoice for one order, from the account's own data. */
export function Receipt() {
  const { session, ready, api } = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [order, setOrder] = useState("");
  useEffect(() => setOrder(new URLSearchParams(window.location.search).get("order") ?? ""), []);
  useEffect(() => {
    if (!session) return;
    api("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then(setMe)
      .catch(() => {});
  }, [session, api]);
  if (ready && !session)
    return (
      <p>
        <Link href="/signin?next=/account?tab=purchases" className="link">
          Sign in
        </Link>{" "}
        to see your invoice.
      </p>
    );
  if (!me) return <p>Loading…</p>;
  const lines = me.purchases.filter((p) => p.razorpay_order_id === order);
  if (!lines.length) return <p>That order isn&apos;t on this account.</p>;
  const total = lines.reduce((n, l) => n + l.amount, 0);
  return (
    <div className="mx-auto max-w-[720px]">
      <div className="mb-4 flex justify-between gap-3 print:hidden">
        <Link href="/account?tab=purchases" className="link">
          ← Back to purchases
        </Link>
        <button type="button" className="btn btn-main btn-sm" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
      <article className="rounded-[20px] border border-indigo/14 bg-white p-6 sm:p-10 print:border-0 print:p-0">
        <div className="flex flex-wrap justify-between gap-4">
          <div>
            <p className="h3">Invoice</p>
            <p className="mt-1 text-sm">Order {order}</p>
            <p className="text-sm">{lines[0].paid_at ? `Paid ${formatDate(lines[0].paid_at)}` : ""}</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-extrabold">Marketers Buffet</p>
            <p>marketersbuffet.com</p>
          </div>
        </div>
        <div className="mt-8 text-sm">
          <p className="label">Billed to</p>
          <p className="mt-1">{me.profile.name || me.profile.displayName}</p>
          {me.profile.company ? <p>{me.profile.company}</p> : null}
          <p>{me.user.email}</p>
        </div>
        <table className="mt-8 w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-indigo/14 text-sm">
              <th className="py-2 font-extrabold">Item</th>
              <th className="py-2 text-right font-extrabold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={`${l.kind}-${l.slug}`} className="border-b border-indigo/10">
                <td className="py-3">{l.name ?? me.templates[l.slug]?.name ?? l.slug}</td>
                <td className="py-3 text-right">{formatPrice(l.amount / 100)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="py-3 font-extrabold">Total paid</td>
              <td className="py-3 text-right font-extrabold">{formatPrice(total / 100)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="mt-8 text-sm">Paid online through Razorpay. Digital download: no refunds once downloaded, except for a broken or wrong file. Need your GST number on it? Reply to the payment email with the order number.</p>
      </article>
    </div>
  );
}
