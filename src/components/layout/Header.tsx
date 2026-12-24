"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { nav } from "@/content/site";
import { Logo, LogoTwoLine } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/components/providers/AuthProvider";
import { openSearch, SearchPanel } from "./SearchPanel";
import { MobileMenu } from "./MobileMenu";

/** Pages with their own header colour (the menu sits on that colour, no bar of its own). */
const TONE_BY_PATH: [RegExp, string][] = [
  [/^\/$/, "yellow"],
  [/^\/blog/, "lilac"],
  [/^\/automations/, "mint"],
  [/^\/ai-edge/, "blue"],
  [/^\/templates/, "pink"],
  [/^\/masterclasses/, "yellow"],
  [/^\/newsletter/, "lilac"],
  [/^\/book-a-call/, "mint"],
  [/^\/stickers/, "indigo"],
  [/^\/for-you/, "yellow"],
];

/**
 * Menu (handoff): logo, Blog, Automations, AI in Marketing, Templates,
 * Masterclasses, Newsletter, and one Book a call button. Search and sign in sit
 * beside Book a call (open decision in the handoff, developer suggestion).
 * The bar sits on top of the page header colour, so there is no separate strip.
 */
export function Header() {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const { session } = useAuth();
  useEffect(() => setMenu(false), [path]);

  if (path.startsWith("/admin")) return null;
  const tone = TONE_BY_PATH.find(([r]) => r.test(path))?.[1] ?? "offwhite";
  const dark = tone === "blue" || tone === "indigo";
  const active = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <>
      <header className={`site-header absolute inset-x-0 top-0 z-[60] ${dark ? "text-white" : "text-indigo"}`}>
        <div className="shell flex h-[84px] items-center justify-between gap-4">
          <Link href="/" aria-label="Marketers Buffet, home" className="shrink-0">
            <Logo variant={dark ? "dark" : "light"} className="hidden h-[42px] w-auto sm:block" />
            <LogoTwoLine variant={dark ? "dark" : "light"} className="h-[46px] w-auto sm:hidden" />
          </Link>
          <nav aria-label="Main" className="hidden xl:block">
            <ul className="flex items-center gap-1">
              {nav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} aria-current={active(n.href) ? "page" : undefined} className="small link-quiet inline-flex min-h-11 items-center px-2.5">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <button type="button" onClick={openSearch} className="hidden size-11 place-items-center rounded-full bg-white text-indigo xl:grid" aria-label="Search (Ctrl or Command + K)">
              <Icon name="search" size={19} />
            </button>
            <Link href={session ? "/account" : "/signin"} className="hidden size-11 place-items-center rounded-full bg-white text-indigo xl:grid" aria-label={session ? "Your account" : "Sign in"}>
              <Icon name="user" size={19} />
            </Link>
            <Link href="/book-a-call" className="btn btn-second btn-sm">
              Book a call
            </Link>
            <button type="button" onClick={() => setMenu(true)} className="grid size-11 place-items-center rounded-full bg-white text-indigo xl:hidden" aria-expanded={menu} aria-controls="mobile-menu" aria-label="Open menu">
              <Icon name="menu-2" size={20} />
            </button>
          </div>
        </div>
      </header>
      <MobileMenu open={menu} onClose={() => setMenu(false)} signedIn={Boolean(session)} />
      <SearchPanel />
    </>
  );
}
