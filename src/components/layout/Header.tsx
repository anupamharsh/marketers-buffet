"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { NavItem } from "@/content/page-layout";
import { useEdit } from "@/components/page/store";
import { Logo, LogoIcon, LogoTwoLine } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { openSearch, SearchPanel } from "./SearchPanel";
import { MobileMenu } from "./MobileMenu";
import { AccountButton } from "./AccountButton";

/** Pages whose top section is dark, so the bar's text is white until it shrinks. */
const DARK_TOP: RegExp[] = [/^\/ai-in-marketing(\/|$)/];
/** Pages whose top section is lilac: the "current page" pill is white there, so it still shows. */
const LILAC_TOP: RegExp[] = [/^\/blog(\/|$)/, /^\/newsletter/];

/**
 * Menu bar (round 2): stays on screen. At the top it is full width and shows the
 * banner colour; after 80px of scroll it shrinks into one floating off-white bar
 * (60px high, up to 1120px wide, 30px corners, 12px from the top, 85% with a 14px blur).
 * Items: Blog, Automations, AI in Marketing, Templates, Masterclasses, then search,
 * Book a Call and the account button. On phones: logo, search, account, menu.
 */
export function Header({ nav: liveNav }: { nav: NavItem[] }) {
  // The menu can be changed in the page editor; its draft shows in the editor and on shared links.
  const e = useEdit();
  const nav = (e.mode !== "live" && e.site ? e.site.nav : liveNav).filter((n) => !n.hidden);
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [small, setSmall] = useState(false);
  /** Reading progress on long posts, 0 to 1 (null: not a long post). */
  const [read, setRead] = useState<number | null>(null);
  useEffect(() => setMenu(false), [path]);

  useEffect(() => {
    // Clean up For you answers left in browsers from before round 2.
    try {
      localStorage.removeItem("mb-foryou-v1");
      localStorage.removeItem("mb-seen-v1");
    } catch {}
  }, []);

  useEffect(() => {
    // A thin line in the menu bar shows how far through a long post the reader is.
    if (!/^\/(blog|automations|ai-in-marketing)\/[^/]+$/.test(path)) return setRead(null);
    let frame = 0;
    const on = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const body = document.getElementById("article-body");
        if (!body) return setRead(null);
        const r = body.getBoundingClientRect();
        if (r.height < window.innerHeight * 1.5) return setRead(null);
        setRead(Math.min(1, Math.max(0, (window.innerHeight * 0.4 - r.top) / r.height)));
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [path]);

  useEffect(() => {
    const on = () => setSmall(window.scrollY > 80);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [path]);

  if (path.startsWith("/admin")) return null;
  const dark = !small && DARK_TOP.some((r) => r.test(path));
  const lilacTop = !small && LILAC_TOP.some((r) => r.test(path));
  const active = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <>
      <header className="site-header pointer-events-none fixed inset-x-0 top-0 z-[60]">
        <div
          className={`pointer-events-auto relative mx-auto flex items-center justify-between gap-3 transition-all duration-[250ms] ease-out motion-reduce:transition-none ${
            small
              ? "mt-3 h-[60px] w-[calc(100%-24px)] max-w-[1120px] rounded-[30px] bg-offwhite/85 px-3 text-indigo [--second-bg:#ff9ad5] [&_.ring-soft]:shadow-[inset_0_0_0_1px_rgb(26_11_75/0.14)] shadow-[0_8px_28px_rgb(26_11_75/0.14)] backdrop-blur-[14px] supports-[not(backdrop-filter:blur(1px))]:bg-offwhite sm:px-5"
              : `mt-0 h-[84px] w-full max-w-[calc(1280px+2*clamp(20px,4vw,48px))] px-[clamp(20px,4vw,48px)] ${dark ? "text-white" : "text-indigo"}`
          }`}
        >
          <Link href="/" aria-label="Marketers Buffet, home" className="shrink-0">
            {small ? (
              <>
                <Logo variant="light" className="hidden h-[32px] w-auto md:block" />
                <LogoIcon variant="light" className="h-[36px] w-auto md:hidden" />
              </>
            ) : (
              <>
                <Logo variant={dark ? "dark" : "light"} className="hidden h-[42px] w-auto sm:block" />
                <LogoTwoLine variant={dark ? "dark" : "light"} className="hidden h-[40px] w-auto min-[360px]:block min-[400px]:h-[46px] sm:hidden" />
                <LogoIcon variant={dark ? "dark" : "light"} className="h-[38px] w-auto min-[360px]:hidden" />
              </>
            )}
          </Link>
          <nav aria-label="Main" className="hidden xl:block">
            <ul className="flex items-center gap-1">
              {nav.map((n) => (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active(n.href) ? "page" : undefined}
                    className={`small inline-flex min-h-10 items-center rounded-full px-3 transition-colors hover:underline hover:decoration-2 hover:underline-offset-4 ${
                      active(n.href) ? `${lilacTop ? "bg-white" : "bg-lilac"} text-indigo` : ""
                    }`}
                  >
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button type="button" onClick={openSearch} className="ring-soft grid size-11 place-items-center rounded-full bg-white text-indigo" aria-label="Search (Ctrl or Command + K)">
              <Icon name="search" size={19} />
            </button>
            <Link href="/book-a-call" className="btn btn-second btn-sm hidden xl:inline-flex">
              Book a Call
            </Link>
            <AccountButton />
            <button type="button" onClick={() => setMenu(true)} className="ring-soft grid size-11 place-items-center rounded-full bg-white text-indigo xl:hidden" aria-expanded={menu} aria-controls="mobile-menu" aria-label="Open menu">
              <Icon name="menu-2" size={20} />
            </button>
          </div>
          {read !== null && small ? (
            <span aria-hidden className="pointer-events-none absolute inset-x-6 bottom-0 h-[3px] overflow-hidden rounded-full bg-indigo/10">
              <span className="block h-full origin-left rounded-full bg-blue" style={{ transform: `scaleX(${read})` }} />
            </span>
          ) : null}
        </div>
      </header>
      <MobileMenu open={menu} onClose={() => setMenu(false)} nav={nav} />
      <SearchPanel />
    </>
  );
}
