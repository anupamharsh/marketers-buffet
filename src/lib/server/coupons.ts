import "server-only";
import { q } from "./db";
import { ValidationError } from "./validate";

/*
 * Coupon codes (round 1 functional spec, "Checkout"): percent or flat, start and end
 * dates, a total limit, a limit per email, chosen products only, members (signed-in) only.
 * Checked on the server when the order is made; counted when the payment arrives.
 */

export type Coupon = {
  code: string;
  kind: "percent" | "flat";
  value: number;
  starts_at: string | null;
  expires_at: string | null;
  max_uses: number | null;
  per_user: number | null;
  products: string[] | null;
  members_only: boolean;
  active: boolean;
  uses: number;
  note: string | null;
};
export type Priced = { kind: string; slug: string; amount: number /* paise */ };

export const cleanCode = (v: unknown) => (typeof v === "string" ? v.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30) : "");

/**
 * The discount a code gives on these items, in paise, or why it doesn't apply.
 * `afterOther` is what is left to pay after other discounts (the sticker bundle).
 */
export async function applyCoupon(raw: unknown, items: Priced[], who: { email: string | null; userId: string | null }, afterOther: number): Promise<{ code: string; off: number } | { error: string } | null> {
  const code = cleanCode(raw);
  if (!code) return null;
  const rows = await q<Coupon>("select * from mb.coupons where code = $1", [code]);
  const c = rows[0];
  const now = Date.now();
  if (!c || !c.active) return { error: "That code doesn't exist. Check the spelling?" };
  if (c.starts_at && now < Date.parse(c.starts_at)) return { error: "That code isn't open yet." };
  if (c.expires_at && now > Date.parse(c.expires_at)) return { error: "That code has ended." };
  if (c.max_uses !== null && c.uses >= c.max_uses) return { error: "That code has been used up." };
  if (c.members_only && !who.userId) return { error: "That code is for members. Sign in first." };
  if (c.per_user !== null && who.email) {
    const [u] = await q<{ n: number }>("select count(*)::int as n from mb.orders where coupon = $1 and status = 'paid' and lower(email) = lower($2)", [code, who.email]);
    if (u.n >= c.per_user) return { error: "You've already used that code." };
  }
  const fits = items.filter((i) => !c.products?.length || c.products.includes(`${i.kind}:${i.slug}`));
  if (!fits.length) return { error: "That code doesn't work on what's in your cart." };
  const base = Math.min(afterOther, fits.reduce((n, i) => n + i.amount, 0));
  const off = c.kind === "percent" ? Math.round((base * Math.min(100, c.value)) / 100) : Math.min(base, c.value * 100);
  return { code, off };
}

/** Counted once, when the order is paid. */
export const countCoupon = (code: string | null) => (code ? q("update mb.coupons set uses = uses + 1 where code = $1", [code]).then(() => undefined) : Promise.resolve());

export function cleanCoupon(o: Record<string, unknown>) {
  const code = cleanCode(o.code);
  if (code.length < 3) throw new ValidationError("Codes are 3 to 30 letters, numbers, - or _.");
  const kind = o.kind === "flat" ? "flat" : "percent";
  const value = Math.round(Number(o.value));
  if (!(value > 0) || (kind === "percent" && value > 100) || value > 500000) throw new ValidationError(kind === "percent" ? "Percent off is 1 to 100." : "Rupees off must be more than 0.");
  const when = (v: unknown) => (typeof v === "string" && v && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null);
  const n = (v: unknown) => (v === "" || v === null || v === undefined ? null : Math.max(1, Math.min(100000, Math.round(Number(v)) || 1)));
  const products = (Array.isArray(o.products) ? o.products : [])
    .filter((p): p is string => typeof p === "string" && /^(template|sticker_pack|masterclass|ebook):[a-z0-9-]{1,90}$/.test(p))
    .slice(0, 50);
  return { code, kind, value, starts_at: when(o.starts_at), expires_at: when(o.expires_at), max_uses: n(o.max_uses), per_user: n(o.per_user), products: products.length ? products : null, members_only: o.members_only === true, active: o.active !== false, note: typeof o.note === "string" ? o.note.slice(0, 200) : null };
}
