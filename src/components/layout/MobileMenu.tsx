"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { nav } from "@/content/site";
import { Logo } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { openSearch } from "./SearchPanel";

/** Phone menu: same items as the desktop menu, big tap targets, Book a call always visible. */
export function MobileMenu({ open, onClose, signedIn }: { open: boolean; onClose: () => void; signedIn: boolean }) {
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
        <ul className="grid gap-1">
          {nav.map((n, i) => (
            <li key={n.href}>
              <Link ref={i === 0 ? first : undefined} href={n.href} onClick={onClose} className="h2 block py-2">
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/book-a-call" onClick={onClose} className="btn btn-main">
            Book a call
          </Link>
          <Link href={signedIn ? "/account" : "/signin"} onClick={onClose} className="btn btn-second">
            {signedIn ? "Your account" : "Sign in"}
          </Link>
          <button
            type="button"
            className="btn btn-second"
            onClick={() => {
              onClose();
              window.setTimeout(openSearch, 50);
            }}
          >
            <Icon name="search" size={18} /> Search
          </button>
        </div>
      </nav>
    </div>
  );
}
