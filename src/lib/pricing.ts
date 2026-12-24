import { STICKER_PACKS } from "@/content/stickers";

/**
 * Sticker bundle (Harsh, Dec 2026): all 14 packs in one order are 20% off.
 * Single packs, or any smaller mix, are full price. Shared by the cart (to show
 * the total) and the server (which charges it), so the two always agree.
 * Amounts are in paise.
 */
export const BUNDLE_PERCENT = 20;
export const PACK_COUNT = STICKER_PACKS.length;

export function bundleDiscount(packSlugs: string[], packTotalPaise: number) {
  const unique = new Set(packSlugs.filter((s) => STICKER_PACKS.some((p) => p.slug === s)));
  return unique.size === PACK_COUNT ? Math.round((packTotalPaise * BUNDLE_PERCENT) / 100) : 0;
}

/** "₹39" or "₹436.80" */
export function rupees(paise: number) {
  const r = paise / 100;
  return `₹${Number.isInteger(r) ? r.toLocaleString("en-IN") : r.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const allPaise = STICKER_PACKS.reduce((n, p) => n + p.price * 100, 0);
/** Price of all packs before and after the bundle discount. */
export const BUNDLE = { full: allPaise, price: allPaise - bundleDiscount(STICKER_PACKS.map((p) => p.slug), allPaise) };
