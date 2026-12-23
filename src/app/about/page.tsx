import type { Metadata } from "next";
import Link from "next/link";
import { getCopy, lines, siteFrom } from "@/lib/server/content";
import { getSite } from "@/lib/server/content";
import { rich } from "@/lib/text";
import { Heading } from "@/components/ui/Heading";
import { Cover } from "@/components/ui/Cover";
import { Icon } from "@/components/ui/Icon";
import { ProfileCard } from "@/components/home/Sections";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: "About",
    description: `Behind Marketers Buffet: ${site.owner}, ${site.role} at ${site.company}, ${site.city}.`,
    alternates: { canonical: "/about" },
  };
}

const LINKS = [
  { label: "Blog", href: "/blog", shape: "dots" as const },
  { label: "Automations", href: "/automations", shape: "lines" as const },
  { label: "The AI edge", href: "/ai-edge", shape: "circles" as const },
  { label: "Templates", href: "/templates", shape: "waves" as const },
];

export default async function AboutPage() {
  const copy = await getCopy();
  const site = siteFrom(copy);
  const STORY = copy["about.story"].split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const SKILLS = lines(copy["about.skills"]);
  const JOURNEY = lines(copy["about.journey"]);
  return (
    <>
      <header className="shell pb-12 pt-32 md:pt-40">
        <Heading as="h1" label="About" lead="Behind" tail="Marketers Buffet." />
      </header>

      <section className="shell" aria-label="Profile">
        <ProfileCard link={false} site={site} blurb={copy["home.behind.text"]} />
      </section>

      <section className="shell section grid gap-12 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="story">
        <div>
          <h2 id="story" className="t-h1 text-ink">
            My <span className="tail">story</span>
          </h2>
        </div>
        <div className="prose-mb text-ink">
          {STORY.map((p, i) => (
            <p key={i} className={i === STORY.length - 1 ? "font-semibold" : ""}>
              {rich(p)}
            </p>
          ))}
        </div>
      </section>

      <section className="panel on-dark bg-indigo" aria-labelledby="work">
        <div className="shell section relative z-[1] grid gap-12 lg:grid-cols-2">
          <div>
            <h2 id="work" className="t-h1 text-ink">
              What I <span className="tail">work on</span>
            </h2>
            <ul className="mt-8 flex flex-wrap gap-2">
              {SKILLS.map((s) => (
                <li key={s} className="pill pill-lilac !h-9 !px-4 !text-[0.875rem]">
                  {s}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="t-label !text-lilac">Journey</h2>
            <ol className="mt-6 grid gap-0 border-l border-white/15">
              {JOURNEY.map((j, i) => (
                <li key={j} className="relative pb-8 pl-8 last:pb-0">
                  <span aria-hidden className={`absolute -left-[7px] top-1 h-3.5 w-3.5 rounded-full ${i === JOURNEY.length - 1 ? "bg-lilac" : "border border-lilac bg-indigo"}`} />
                  <span className="block text-lg font-semibold text-offwhite">{j}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="explore">
        <h2 id="explore" className="t-h1 text-ink">
          Take what <span className="tail">helps.</span>
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LINKS.map((l) => (
            <li key={l.label}>
              <Link href={l.href} className="card group !h-auto">
                <Cover cover={{ shape: l.shape, tone: "indigo" }} className="card-cover aspect-[16/6] sm:aspect-[16/9]" />
                <span className="flex items-center justify-between px-3 pb-2 pt-4">
                  <span className="font-semibold text-ink">{l.label}</span>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-indigo text-offwhite transition-colors duration-200 group-hover:bg-indigo-2 dark:bg-lilac dark:text-indigo">
                    <Icon name="arrow-right" size={16} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-12 flex flex-wrap items-center gap-4">
          <Link href="/book-a-call" className="btn btn-primary">
            Book a call
          </Link>
          <span className="text-muted">First 30 minutes free.</span>
        </div>
      </section>
    </>
  );
}
