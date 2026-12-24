import Link from "next/link";
import { PlainHeader } from "@/components/layout/PlainHeader";
import { CartButton, CartPanel } from "./CartPanel";

/** Shop pages have their own small header (designs 17 and 18): logo, the cart once it has something, and one link back. */
export function ShopHeader({ back }: { back: { href: string; label: string } }) {
  return (
    <>
      <PlainHeader>
        <div className="flex items-center gap-4">
          <CartButton />
          <Link href={back.href} className="link small">
            {back.label}
          </Link>
        </div>
      </PlainHeader>
      <CartPanel />
    </>
  );
}
