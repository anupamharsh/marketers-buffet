/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { EditablePage } from "@/components/page/EditablePage";
import Link from "next/link";
import { getCopy, getSite, lines, photosFrom, siteFrom } from "@/lib/server/content";
import { rich } from "@/lib/text";
import { SECTIONS } from "@/content/site";
import { Heading } from "@/components/ui/SectionHeader";
import { CharacterArt } from "@/components/brand/Character";
import { CHARACTER_DATA } from "@/content/character-data";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: "About",
    description: `Behind Marketers Buffet: ${site.owner}, ${site.role} at ${site.company}, ${site.city}.`,
    alternates: { canonical: "/about" },
  };
}

const EXPLORE = [SECTIONS.blog, SECTIONS.automations, SECTIONS["ai-edge"], SECTIONS.templates];
const restFace = (id: string) => (CHARACTER_DATA.positions as unknown as Record<string, { default: { eyes: string; mouth: string; extra: string } }>)[id].default;

/**
 * About (handoff: "The only human here."). Off-white, no character in the
 * header: the photo is the person. Story, what I work on, and where to go next.
 */
export default async function AboutPage() {
  const copy = await getCopy();
  const site = siteFrom(copy);
  const photo = photosFrom(copy)[0];
  const STORY = copy["about.story"].split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const SKILLS = lines(copy["about.skills"]);
  const JOURNEY = lines(copy["about.journey"]);
  return (
    <EditablePage
      page="about"
      slots={{
        body: (
    <>
      <header className="band on-offwhite">
        <div className="shell grid items-center gap-10 pb-14 pt-28 md:grid-cols-[1fr_auto] md:pb-16 md:pt-32">
          <div className="max-w-[640px]">
            <Heading as="h1" name="About" tagline={copy["home.about.title"]} />
            <p className="mt-5 max-w-[480px]">{copy["home.behind.text"]}</p>
            <p className="label mt-6">
              {site.owner} · {site.role}, {site.company} · {site.city}
            </p>
          </div>
          <div className="soft relative grid aspect-square w-full max-w-[300px] place-items-center overflow-hidden bg-lilac md:w-[300px]">
            {photo ? <img src={photo.src} alt={photo.alt || site.owner} className="absolute inset-0 h-full w-full object-cover" /> : <span className="small">Your photo</span>}
          </div>
        </div>
      </header>

      <section className="band on-offwhite pad" aria-labelledby="story">
        <div className="shell grid gap-10 lg:grid-cols-[200px_minmax(0,680px)] lg:gap-16">
          <h2 id="story" className="h3">
            My story
          </h2>
          <div className="reading">
            {STORY.map((p, i) => (
              <p key={i} className={i === STORY.length - 1 ? "font-extrabold" : ""}>
                {rich(p)}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section className="band on-yellow pad" aria-labelledby="work">
        <div className="shell grid gap-12 lg:grid-cols-2">
          <div>
            <h2 id="work" className="h2">
              What I work on
            </h2>
            <ul className="mt-8 flex flex-wrap gap-2">
              {SKILLS.map((s) => (
                <li key={s} className="pill">
                  {s}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="h3">How I got here</h2>
            <ol className="mt-6 grid border-l-2 border-indigo/25">
              {JOURNEY.map((j, i) => (
                <li key={j} className="relative pb-7 pl-8 last:pb-0">
                  <span aria-hidden className={`absolute -left-[11px] top-1 h-5 w-5 rounded-full border-2 border-indigo ${i === JOURNEY.length - 1 ? "bg-pink" : "bg-white"}`} />
                  <span className="h4 block">{j}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="band on-offwhite pad" aria-labelledby="explore">
        <div className="shell">
          <h2 id="explore" className="h2">
            Take what helps.
          </h2>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {EXPLORE.map((s) => (
              <li key={s.key}>
                <Link href={s.href} className={`card on-${s.tone} group flex items-end justify-between gap-3 p-5`}>
                  <span className="h4">{s.label}</span>
                  <span className="w-[88px] shrink-0 transition-transform duration-200 group-hover:-translate-y-1.5 motion-reduce:transition-none">
                    <CharacterArt id={s.character} face={restFace(s.character)} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band on-mint pad" aria-labelledby="call">
        <div className="shell flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 id="call" className="h2">
              {copy["home.call.title1"]}
            </h2>
            <p className="mt-3 max-w-[460px]">{copy["home.call.text"]}</p>
          </div>
          <Link href="/book-a-call" className="btn btn-main">
            Book a call
          </Link>
        </div>
      </section>
    </>
        ),
      }}
    />
  );
}
