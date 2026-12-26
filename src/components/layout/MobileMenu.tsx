"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { NavItem } from "@/content/page-layout";
import { Logo } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";

/** Phone menu (round 2): Book a Call at the top, then the same items as the desktop menu, with big tap targets. */
export function MobileMenu({ open, onClose, nav }: { open: boolean; onClose: () => void; nav: NavItem[] }) {
  const first = useRef<HTMLAnchorElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" hidden={!open} className="on-yellow fixed inset-0 z-[120] flex flex-col overflow-y-auto xl:hidden">
      <div className="shell flex h-[84px] items-center justify-between">
        <Link href="/" onClick={onClose} aria-label="Marketers Buffet, home">
          <Logo className="h-[38px] w-auto" />
        </Link>
        <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-white" aria-label="Close menu">
          <Icon name="x" size={20} />
        </button>
      </div>
      <nav aria-label="Mobile" className="shell flex-1 pb-10 pt-4">
        <Link href="/book-a-call" onClick={onClose} className="btn btn-main">
          Book a Call
        </Link>
        <ul className="mt-6 grid gap-1">
          {nav.map((n, i) => (
            <li key={n.href}>
              <Link ref={i === 0 ? first : undefined} href={n.href} onClick={onClose} className="h2 block py-2">
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
