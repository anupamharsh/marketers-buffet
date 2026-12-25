/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { AiEdge, Automation, Post, Template } from "@/content/types";
import type { CopyMap } from "@/content/copy";
import type { Photo, SiteInfo } from "@/lib/server/content";
import { Character } from "@/components/brand/Character";
import { Tail } from "@/components/ui/Tail";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { AiEdgeRow, AutomationRows, PostCard, TemplateCard } from "@/components/cards";
import { Heading } from "@/components/ui/SectionHeader";
import { LazyBooking } from "@/components/booking/LazyBooking";

/** Everything the homepage shows, loaded once by the page (database first, starter content as fallback). */
export type HomeData = { copy: CopyMap; site: SiteInfo; photos: Photo[]; posts: Post[]; automations: Automation[]; aiEdge: AiEdge[]; templates: Template[] };

/* Section by section, in the order of design 01. Each section: one flat colour,
   one character, and (round 2) the section name, then the tagline, then the copy. */

/* ── Blog · lilac · Nib ───────────────────────────────────────── */
export function BlogSection({ d }: { d: HomeData }) {
  return (
    <section className="band pattern pat-blog on-lilac pad" aria-labelledby="blog-title">
      <div className="shell">
        <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <Heading id="blog-title" name="Blog" tagline={d.copy["home.blog.title"]} />
            <p className="mt-4 max-w-[420px]">{d.copy["home.latest.line"]}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/blog" className="btn btn-main">
                All posts
              </Link>
            </div>
          </div>
          <div className="w-[150px] justify-self-end md:w-[170px]">
            <Character id="nib" />
          </div>
        </div>
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {d.posts.slice(0, 3).map((p, i) => (
            <li key={p.slug}>
              <PostCard p={p} i={i} />
            </li>
          ))}
        </ul>
      </div>
      <Tail tone="lilac" />
    </section>
  );
}

/* ── Automations · mint · Cog sitting on the list ─────────────── */
export function AutomationsSection({ d }: { d: HomeData }) {
  return (
    <section className="band pattern pat-automations on-mint pad" aria-labelledby="auto-title">
      <div className="shell">
        <div className="grid items-end gap-6 md:grid-cols-[1fr_auto]">
          <div className="pt-6">
            <Heading id="auto-title" name="Automations" tagline={d.copy["home.automations.title1"]} />
            <p className="mt-4 max-w-[420px]">{d.copy["home.automations.text"]}</p>
          </div>
          {/* Cog sits on the edge of the list */}
          <div className="relative z-[1] -mb-[52px] w-[150px] justify-self-end md:mr-16 md:w-[170px]">
            <Character id="cog-sitting" />
          </div>
        </div>
        <div className="relative mt-2">
          <AutomationRows items={d.automations.slice(0, 3)} note={d.copy["home.automations.title2"]} />
        </div>
        <div className="mt-6 text-right">
          <Link href="/automations" className="link">
            All automations
          </Link>
        </div>
      </div>
      <Tail tone="mint" side="right" flip />
    </section>
  );
}

/* ── AI in Marketing · blue · Zed ─────────────────────────────── */
export function AiSection({ d }: { d: HomeData }) {
  return (
    <section className="band pattern pat-ai on-blue pad" aria-labelledby="ai-title">
      <div className="shell grid items-center gap-10 md:grid-cols-[0.9fr_1.1fr]">
        <div className="mx-auto w-[200px] md:w-[260px]">
          <Character id="zed" />
        </div>
        <div>
          <Heading id="ai-title" name="AI in Marketing" tagline="We come in peace. And prompts." />
          <p className="mt-4 max-w-[420px]">{d.copy["home.ai.text"]}</p>
          <ul className="mt-6 grid gap-3 text-indigo">
            {d.aiEdge.slice(0, 3).map((a) => (
              <li key={a.slug}>
                <AiEdgeRow a={a} />
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <Link href="/ai-edge" className="btn btn-main">
              All experiments
            </Link>
          </div>
        </div>
      </div>
      <Tail tone="blue" />
    </section>
  );
}

/* ── Templates · pink · Copycat ───────────────────────────────── */
export function TemplatesSection({ d }: { d: HomeData }) {
  return (
    <section className="band pattern pat-templates on-pink pad" aria-labelledby="tpl-title">
      <div className="shell">
        <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <Heading id="tpl-title" name="Templates" tagline="Go on. Copy it." />
            <p className="mt-4 max-w-[420px]">{d.copy["home.templates.text"]}</p>
          </div>
          <div className="w-[150px] justify-self-end md:w-[170px]">
            <Character id="copycat" />
          </div>
        </div>
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {d.templates.slice(0, 3).map((t, i) => (
            <li key={t.slug}>
              <TemplateCard t={t} i={i} />
            </li>
          ))}
        </ul>
        <div className="mt-6 text-right">
          <Link href="/templates" className="link">
            All templates
          </Link>
        </div>
      </div>
      <Tail tone="pink" side="right" flip />
    </section>
  );
}

/* ── Masterclasses · yellow · Miss Deck ───────────────────────── */
export function MasterclassSection({ d }: { d: HomeData }) {
  return (
    <section className="band pattern pat-masterclasses on-yellow pad" aria-labelledby="mc-title">
      <div className="shell grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <Heading id="mc-title" name="Masterclasses" tagline="Cameras optional. Questions not." />
          <p className="mt-4 max-w-[420px]">{d.copy["home.masterclass.text"]}</p>
          <div className="mt-7 max-w-[420px]">
            <NewsletterForm location="masterclass_waitlist" source="masterclass_waitlist" button="Tell me first" success="You're on the list. Miss Deck will take attendance." />
          </div>
        </div>
        <div className="mx-auto w-[190px] md:w-[230px]">
          <Character id="miss-deck" />
        </div>
      </div>
    </section>
  );
}

/* ── Newsletter · lilac · Kabu (round 2: its own full section) ── */
export function NewsletterSection({ d }: { d: HomeData }) {
  return (
    <section className="band pattern pat-newsletter on-lilac pad" aria-labelledby="nl-title">
      <div className="shell grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <Heading id="nl-title" name="Newsletter" tagline={d.copy["home.newsletter.title1"]} />
          <p className="mt-4 max-w-[460px]">{d.copy["home.newsletter.text"]}</p>
          <div className="mt-7 max-w-[460px]">
            <NewsletterForm location="home" />
          </div>
          {d.copy["home.newsletter.last"] && /^https?:\/\//.test(d.copy["home.newsletter.lastUrl"] || "") ? (
            <p className="mt-5 max-w-[460px] text-[0.95rem]">
              <span className="font-bold">Last issue:</span> {d.copy["home.newsletter.last"]}.{" "}
              <a href={d.copy["home.newsletter.lastUrl"]} target="_blank" rel="noopener noreferrer" className="link">
                Read the last one
              </a>
            </p>
          ) : null}
        </div>
        <div className="mx-auto w-[170px] md:w-[220px]">
          <Character id="kabu" />
        </div>
      </div>
      <Tail tone="lilac" side="right" flip />
    </section>
  );
}

/* ── Book a Call · mint · Tring, with the month calendar on a white card ── */
export function CallSection({ d }: { d: HomeData }) {
  return (
    <section className="band pattern pat-call on-mint pad" aria-labelledby="call-title">
      <div className="shell grid items-start gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <Heading id="call-title" name="Book a Call" tagline={d.copy["home.call.title1"]} />
          <p className="mt-4 max-w-[420px]">{d.copy["home.call.text"]}</p>
          <div className="mt-8 w-[150px] md:w-[190px]">
            <Character id="tring" />
          </div>
        </div>
        <LazyBooking />
      </div>
    </section>
  );
}

/* ── About · off-white · no character ─────────────────────────── */
export function AboutSection({ d }: { d: HomeData }) {
  const photo = d.photos[0];
  return (
    <section className="band on-offwhite pad" aria-labelledby="about-title">
      <div className="shell grid items-center gap-10 md:grid-cols-[auto_1fr]">
        <div className="soft relative grid aspect-square w-full max-w-[300px] place-items-center overflow-hidden bg-lilac">
          {photo ? <img src={photo.src} alt={photo.alt || d.site.owner} className="absolute inset-0 h-full w-full object-cover" /> : <span className="small">Your photo</span>}
        </div>
        <div>
          <Heading id="about-title" name="About" tagline={d.copy["home.about.title"]} />
          <p className="mt-4 max-w-[480px]">{d.copy["home.behind.text"]}</p>
          <div className="mt-7">
            <Link href="/about" className="btn btn-second">
              Read my story
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
