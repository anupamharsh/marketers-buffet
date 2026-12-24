import Link from "next/link";
import type { ReactNode } from "react";
import { Logo, LogoTwoLine } from "@/components/brand/Logo";

/**
 * Small header for pages without the menu (404, error and the sticker shop,
 * designs 09, 17 and 18): logo on the left, a note or links on the right.
 * The page wrapper needs data-own-header, which hides the main header (globals.css).
 */
export function PlainHeader({ note, children }: { note?: string; children?: ReactNode }) {
  return (
    <div className="shell flex h-[84px] items-center justify-between gap-4">
      <Link href="/" aria-label="Marketers Buffet, home" className="shrink-0">
        <Logo variant="light" className="hidden h-[42px] w-auto sm:block" />
        <LogoTwoLine variant="light" className="h-[46px] w-auto sm:hidden" />
      </Link>
      {children ?? <p className="small">{note}</p>}
    </div>
  );
}
