"use client";
import { STICKER_PACKS } from "@/content/stickers";
import { cart } from "@/lib/cart";
import { track } from "@/lib/analytics";
import { BUNDLE, BUNDLE_PERCENT, PACK_COUNT, rupees } from "@/lib/pricing";

/** "All 14 packs, 20% off": puts every pack in the cart and opens it. */
export function BuyAll() {
  return (
    <div id="bundle" className="on-yellow soft scroll-mt-6 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
      <div>
        <p className="h3">
          All {PACK_COUNT} packs, {BUNDLE_PERCENT}% off
        </p>
        <p className="mt-1">
          {PACK_COUNT * 14} stickers for <span className="font-extrabold">{rupees(BUNDLE.price)}</span> instead of <s>{rupees(BUNDLE.full)}</s>.
        </p>
      </div>
      <button
        type="button"
        className="btn btn-main shrink-0"
        onClick={() => {
          cart.addMany(STICKER_PACKS.map((p) => ({ kind: "sticker_pack", slug: p.slug })));
          track({ event: "add_to_cart", item: "all sticker packs", price: BUNDLE.price / 100 });
          cart.open();
        }}
      >
        Get all {PACK_COUNT}
      </button>
    </div>
  );
}
