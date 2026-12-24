"use client";
import Link from "next/link";
import { cart, useCart } from "@/lib/cart";
import { track } from "@/lib/analytics";

/** "Buy the pack" puts the pack in the cart and opens it, so more packs can join the same order. */
export function BuyPack({ slug, name, price }: { slug: string; name: string; price: number }) {
  const lines = useCart();
  const inCart = lines.some((l) => l.slug === slug);
  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        className="btn btn-main"
        onClick={() => {
          if (!inCart) {
            cart.add({ kind: "sticker_pack", slug });
            track({ event: "add_to_cart", item: name, price });
          }
          cart.open();
        }}
      >
        {inCart ? "In your cart" : "Buy the pack"}
      </button>
      <Link href="/stickers" className="btn btn-second">
        See other packs
      </Link>
    </div>
  );
}
