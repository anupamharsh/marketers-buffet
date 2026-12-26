"use client";
import { useEffect, useMemo, useState } from "react";
import { formatDate } from "@/lib/text";
import { fail, useAdminApi, type Item } from "./kit";

type Col = { key: string; label: string; render?: (v: unknown, row: Item) => React.ReactNode };

const COLS: Record<string, { title: string; hint: string; cols: Col[] }> = {
  orders: {
    title: "Orders",
    hint: "Paid and attempted purchases from Razorpay. Refund in the Razorpay dashboard; the order turns Refunded by itself.",
    cols: [
      { key: "invoice_no", label: "Invoice" },
      { key: "created_at", label: "Date", render: (v) => (v ? formatDate(String(v)) : "") },
      { key: "items", label: "Items" },
      { key: "email", label: "Buyer" },
      { key: "rupees", label: "Amount", render: (v) => `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` },
      { key: "discount", label: "Discount", render: (v) => (Number(v) ? `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "") },
      { key: "status", label: "Status" },
    ],
  },
  searches: {
    title: "Searches with no results",
    hint: "What visitors searched for and didn't find, most asked first (last 90 days, no names). This list is a content plan.",
    cols: [
      { key: "q", label: "Search" },
      { key: "times", label: "Times" },
      { key: "kind", label: "Where", render: (v) => (v ? String(v) : "Everywhere") },
      { key: "last", label: "Last searched", render: (v) => (v ? formatDate(String(v)) : "") },
    ],
  },
  buff: {
    title: "Buff AI questions",
    hint: "What visitors asked Buff in the last 90 days. Emails and phone numbers are removed. Status: ai = answered by the AI, plain = answered from the site's lists, limited = visitor hit the daily limit, capped = the site hit its daily or monthly cap, error = the AI service failed.",
    cols: [
      { key: "created_at", label: "When", render: (v) => (v ? `${formatDate(String(v))} ${new Date(String(v)).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}` : "") },
      { key: "question", label: "Question" },
      { key: "intent", label: "Type" },
      { key: "path", label: "Page" },
      { key: "status", label: "Status" },
    ],
  },
  helpful: {
    title: "Did this help?",
    hint: "Yes and no at the end of each piece, with the optional line readers wrote. One answer per browser. Low shares show which pieces to improve.",
    cols: [
      { key: "kind", label: "Section" },
      { key: "slug", label: "Piece" },
      { key: "yes", label: "Yes" },
      { key: "no", label: "No" },
      { key: "share", label: "Yes share", render: (v) => `${v}%` },
      { key: "notes", label: "What they wrote" },
      { key: "last", label: "Last answer", render: (v) => (v ? formatDate(String(v)) : "") },
    ],
  },
  calls: {
    title: "Booked calls",
    hint: "Filled in by the Cal ID webhook.",
    cols: [
      { key: "start_at", label: "When", render: (v) => (v ? `${formatDate(String(v))} ${new Date(String(v)).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}` : "") },
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "title", label: "Call" },
      { key: "status", label: "Status" },
    ],
  },
};

/** Read-only tables of customer data (admins only) with a CSV download. */
export function DataTable({ what }: { what: "orders" | "calls" | "buff" | "searches" | "helpful" }) {
  const { call, raw } = useAdminApi();
  const [rows, setRows] = useState<Item[] | null>(null);
  const [q, setQ] = useState("");
  const cfg = COLS[what];

  useEffect(() => {
    setRows(null);
    call(`/api/admin/data?what=${what}`)
      .then((d) => setRows(d.rows))
      .catch((e) => {
        setRows([]);
        fail(e);
      });
  }, [call, what]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => !t || Object.values(r).join(" ").toLowerCase().includes(t));
  }, [rows, q]);

  async function download() {
    try {
      const r = await raw(`/api/admin/data?what=${what}&format=csv`);
      if (!r.ok) throw new Error("Couldn't export.");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${what}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      fail(e);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-extrabold">{cfg.title}</h2>
          <p className="mt-1 max-w-2xl text-sm text-indigo/65">{cfg.hint}</p>
        </div>
        <button type="button" className="adm-btn adm-btn-quiet" onClick={download} disabled={!rows?.length}>
          Download CSV
        </button>
      </div>
      <input type="search" className="adm-field max-w-xs" placeholder="Search" aria-label={`Search ${cfg.title.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />
      {rows === null ? (
        <p className="text-indigo/65">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">Nothing here yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-indigo/12 bg-white">
          <table className="w-full min-w-[560px] border-collapse text-left text-[0.9rem]">
            <caption className="sr-only">{cfg.title}</caption>
            <thead>
              <tr>
                {cfg.cols.map((c) => (
                  <th key={c.key} scope="col" className="border-b border-indigo/12 px-4 py-3 font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, 500).map((r, i) => (
                <tr key={i} className="border-b border-indigo/12 last:border-0">
                  {cfg.cols.map((c) => (
                    <td key={c.key} className="px-4 py-2.5 text-indigo/65">
                      {c.render ? c.render(r[c.key], r) : String(r[c.key] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length > 500 ? <p className="p-3 text-xs text-indigo/65">Showing the first 500. Download the CSV for all {shown.length}.</p> : null}
        </div>
      )}
    </div>
  );
}
