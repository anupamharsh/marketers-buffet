"use client";
import { useId, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { priceWithCoupon, type CheckoutItem } from "@/lib/checkout";
import { formatPrice } from "@/lib/text";

/** "Have a code?" at checkout. The server checks the code again when the order is made. */
export function CouponField({ items, value, onChange }: { items: CheckoutItem[]; value: string; onChange: (code: string, total: number | null) => void }) {
  const id = useId();
  const { api } = useAuth();
  const [open, setOpen] = useState(Boolean(value));
  const [code, setCode] = useState(value);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open)
    return (
      <button type="button" className="link justify-self-start text-[0.95rem] font-semibold" onClick={() => setOpen(true)}>
        Have a code?
      </button>
    );
  async function apply() {
    const c = code.trim();
    if (!c) {
      onChange("", null);
      return setMsg(null);
    }
    setBusy(true);
    try {
      const d = await priceWithCoupon(api, items, c);
      onChange(d.coupon ?? "", d.total);
      setMsg({ ok: true, text: `Code applied: ${formatPrice(d.discount / 100)} off. You pay ${formatPrice(d.total / 100)}.` });
    } catch (e) {
      onChange("", null);
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-2">
      <label htmlFor={`${id}-c`} className="label">
        Code
      </label>
      <div className="flex gap-2">
        <input
          id={`${id}-c`}
          className="field min-w-0 flex-1 uppercase"
          value={code}
          maxLength={30}
          autoComplete="off"
          onChange={(e) => {
            setCode(e.target.value);
            setMsg(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void apply();
            }
          }}
        />
        <button type="button" className="btn btn-second shrink-0" disabled={busy} onClick={apply}>
          {busy ? "Checking…" : "Apply"}
        </button>
      </div>
      {msg ? (
        <p role={msg.ok ? "status" : "alert"} className={`text-[0.9rem] font-bold ${msg.ok ? "" : "text-[#b3320b]"}`}>
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}
