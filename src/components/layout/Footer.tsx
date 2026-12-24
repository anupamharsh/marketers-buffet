"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { legal, nav } from "@/content/site";
import type { SiteInfo } from "@/lib/server/content";
import { track } from "@/lib/analytics";
import { OPEN_COOKIES } from "./CookieBanner";

/**
 * Footer, indigo. On the homepage the sticker wall and the big name come just
 * before it (StickerFooter, design 06), so here it is only the social and legal
 * links. Other pages get the link columns and the big name, with no stickers
 * (handoff: stickers only in the homepage footer and the shop).
 */
export function Footer({ site }: { site: SiteInfo }) {
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  if (path === "/") return <HomeFooterLinks site={site} />;
  return (
    <footer className="on-indigo mt-auto" aria-label="Site footer">
      <div className="shell pb-10 pt-14 md:pt-20">
        <nav aria-label="Footer" className="grid gap-8 sm:grid-cols-2 md:grid-cols-3">
          <div>
            <p className="label text-paleyellow">Explore</p>
            <ul className="mt-3 grid gap-1">
              {[...nav, { href: "/book-a-call", label: "Book a call" }, { href: "/stickers", label: "Sticker packs" }].map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="link-quiet inline-flex min-h-11 items-center">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label text-paleyellow">About</p>
            <ul className="mt-3 grid gap-1">
              <li>
                <Link href="/about" className="link-quiet inline-flex min-h-11 items-center">
                  About
                </Link>
              </li>
              <li>
                <Link href="/masterclasses/host" className="link-quiet inline-flex min-h-11 items-center">
                  Host a masterclass
                </Link>
              </li>
              <li>
                <Link href="/for-you" className="link-quiet inline-flex min-h-11 items-center">
                  Pick posts for me
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="label text-paleyellow">Say hello</p>
            <ul className="mt-3 grid gap-1">
              <li>
                <a href={site.instagram} target="_blank" rel="noopener noreferrer" onClick={() => track({ event: "social_click", platform: "instagram" })} className="link-quiet inline-flex min-h-11 items-center">
                  Instagram
                </a>
              </li>
              <li>
                <a href={site.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => track({ event: "social_click", platform: "linkedin" })} className="link-quiet inline-flex min-h-11 items-center">
                  LinkedIn
                </a>
              </li>
              <li>
                <a href={`mailto:${site.email}`} className="link-quiet inline-flex min-h-11 items-center break-all">
                  {site.email}
                </a>
              </li>
            </ul>
          </div>
        </nav>

        <p aria-hidden className="mt-14 select-none text-center font-extrabold leading-[0.95] tracking-[-0.045em] text-yellow" style={{ fontSize: "clamp(2.4rem, 11.6vw, 10.5rem)" }}>
          Marketers Buffet
        </p>

        <div className="mt-10 flex flex-col gap-4 small sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Marketers Buffet</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {legal.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="link">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <button type="button" className="link" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIES))}>
                Cookie settings
              </button>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

/** Design 06, bottom row: Instagram, LinkedIn, email on the left; legal links on the right. */
function HomeFooterLinks({ site }: { site: SiteInfo }) {
  return (
    <footer className="on-indigo" aria-label="Site footer">
      <div className="shell flex flex-col gap-5 pb-10 small md:flex-row md:items-center md:justify-between">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <a href={site.instagram} target="_blank" rel="noopener noreferrer" onClick={() => track({ event: "social_click", platform: "instagram" })} className="link">
              Instagram
            </a>
          </li>
          <li>
            <a href={site.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => track({ event: "social_click", platform: "linkedin" })} className="link">
              LinkedIn
            </a>
          </li>
          <li>
            <a href={`mailto:${site.email}`} className="link break-all">
              {site.email}
            </a>
          </li>
        </ul>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {legal.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="link">
                {l.label}
              </Link>
            </li>
          ))}
          <li>
            <button type="button" className="link" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIES))}>
              Cookie settings
            </button>
          </li>
        </ul>
      </div>
    </footer>
  );
}
