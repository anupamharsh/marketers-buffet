import type { Metadata } from "next";
import Link from "next/link";
import { getCopy, getSearchIndex, lines } from "@/lib/server/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SECTIONS } from "@/content/site";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Start here",
  description: "New to Marketers Buffet? Five pieces to start with.",
  alternates: { canonical: "/start-here" },
};
export const revalidate = 300;

/** Start here (round 2 suggested additions): five pieces Harsh picks in Site text. */
export default async function StartHere() {
  const [copy, index] = await Promise.all([getCopy(), getSearchIndex()]);
  const sections = Object.values(SECTIONS);
  const picks = lines(copy["start.picks"] ?? "")
    .slice(0, 5)
    .map((href) => {
      const path = href.replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0].replace(/\/$/, "") || "/";
      const item = index.find((i) => i.href === path);
      if (item) return { href: item.href, label: item.label, title: item.title, sub: item.sub };
      const s = sections.find((x) => x.href === path);
      return s ? { href: s.href, label: "Section", title: s.label, sub: s.title } : null;
    })
    .filter((x): x is { href: string; label: string; title: string; sub: string } => Boolean(x));
  return (
    <>
      <SectionHeader section={{ ...SECTIONS.blog, label: "Start here", tone: "yellow" }} title={copy["start.title"]} intro={copy["start.intro"]} />
      <section className="band on-offwhite pad" aria-label="Five to start with">
        <div className="shell">
          <ol className="grid max-w-[860px] gap-4">
            {picks.map((p, i) => (
              <li key={p.href} className="card relative flex items-center gap-5 p-5 sm:p-6">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-yellow text-[1.25rem] font-extrabold" aria-hidden>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="label">{p.label}</span>
                  <span className="h4 mt-1 block">
                    <Link href={p.href} className="after:absolute after:inset-0 after:content-['']">
                      {p.title}
                    </Link>
                  </span>
                  {p.sub ? <span className="mt-1 block text-[0.95rem]">{p.sub}</span> : null}
                </span>
                <Icon name="arrow-right" size={20} />
              </li>
            ))}
          </ol>
          {picks.length ? null : <p>The picks are on their way.</p>}
        </div>
      </section>
    </>
  );
}
