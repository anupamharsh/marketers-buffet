"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { legal } from "@/content/site";
import type { SiteInfo } from "@/lib/server/content";
import { track } from "@/lib/analytics";
import { Logo } from "@/components/brand/Logo";
import { Icon } from "@/components/ui/Icon";
import { OPEN_COOKIES } from "./CookieBanner";

type FooterLink = { href: string; label: string; external?: boolean; social?: "instagram" | "linkedin" };

/**
 * Footer (round 2), the same on every page: indigo, links only, no stickers or pattern.
 * Four columns on desktop, two on tablet; on phones each link column opens with a tap.
 * Links are 17px with at least 44px of tap height and underline on hover.
 */
export function Footer({ site }: { site: SiteInfo }) {
  const path = usePathname();
  if (path.startsWith("/admin")) return null;

  const columns: { title: string; links: FooterLink[] }[] = [
    {
      title: "Read",
      links: [
        { href: "/blog", label: "Blog" },
        { href: "/automations", label: "Automations" },
        { href: "/ai-edge", label: "AI in Marketing" },
        { href: "/newsletter", label: "Newsletter" },
      ],
    },
    {
      title: "Get",
      links: [
        { href: "/templates", label: "Templates" },
        { href: "/masterclasses", label: "Masterclasses" },
        { href: "/masterclasses/ebooks", label: "E-books" },
        { href: "/stickers", label: "Sticker packs" },
      ],
    },
    {
      title: "Talk",
      links: [
        { href: "/book-a-call", label: "Book a Call" },
        { href: "/masterclasses/host", label: "Host a masterclass" },
        { href: "/about", label: "About" },
        { href: `mailto:${site.email}`, label: "Email", external: true },
      ],
    },
  ];

  return (
    <footer className="on-indigo mt-auto" aria-label="Site footer">
      <div className="shell pb-10 pt-14 md:pt-20">
        <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2 sm:gap-y-10 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="pb-6 sm:pb-0">
            <Link href="/" aria-label="Marketers Buffet, home" className="inline-block">
              <Logo variant="dark" className="h-10 w-auto" />
            </Link>
            <p className="mt-4 max-w-[300px] text-[17px]">{site.tagline}</p>
            <ul className="mt-4 flex gap-2">
              {(
                [
                  { href: site.instagram, label: "Instagram", social: "instagram" },
                  { href: site.linkedin, label: "LinkedIn", social: "linkedin" },
                ] as const
              ).map((s) => (
                <li key={s.social}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    onClick={() => track({ event: "social_click", platform: s.social })}
                    className="grid h-11 w-11 place-items-center rounded-full bg-white/10 transition-colors duration-150 hover:bg-white/20"
                  >
                    <Icon name={s.social === "instagram" ? "brand-instagram" : "brand-linkedin"} size={20} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {columns.map((c) => (
            <FooterColumn key={c.title} title={c.title} links={c.links} />
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 text-[15px] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Marketers Buffet</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {legal.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="link-quiet inline-flex min-h-11 items-center">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <button type="button" className="link-quiet inline-flex min-h-11 items-center" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIES))}>
                Cookie settings
              </button>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

/** One link column. Below 640px the title is a button that opens and closes the list. */
function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <nav aria-label={title} className="border-t border-white/15 sm:border-0">
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-14 w-full items-center justify-between text-left label text-paleyellow sm:hidden"
        >
          {title}
          <Icon name="chevron-down" size={18} className={`transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </button>
        <span className="hidden label text-paleyellow sm:block">{title}</span>
      </h2>
      <ul id={id} className={`${open ? "grid" : "hidden"} gap-0 pb-4 sm:mt-3 sm:grid sm:pb-0`}>
        {links.map((l) => (
          <li key={l.href}>
            {l.external ? (
              <a href={l.href} className="link-quiet inline-flex min-h-11 items-center text-[17px]">
                {l.label}
              </a>
            ) : (
              <Link href={l.href} className="link-quiet inline-flex min-h-11 items-center text-[17px]">
                {l.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
