"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { AiEdge, Automation, Post, Template } from "@/content/types";
import type { CopyMap } from "@/content/copy";
import type { Photo, SiteInfo } from "@/lib/server/content";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { AiEdgeRow, AutomationRows, PostCard, TemplateCard } from "@/components/cards";
import { Heading } from "@/components/ui/SectionHeader";
import { LazyBooking } from "@/components/booking/LazyBooking";
import { Band, Btn, SecCharacter, Txt, useSec } from "@/components/page/Section";

/** Everything the homepage shows, loaded once by the page (database first, starter content as fallback). */
export type HomeData = { copy: CopyMap; site: SiteInfo; photos: Photo[]; posts: Post[]; automations: Automation[]; aiEdge: AiEdge[]; templates: Template[] };

/* Section by section, in the order of design 01. Each section: one flat colour, one
   character, and (round 2) the section name, then the tagline, then the copy. Every
   word, button, colour and character can be changed in the page editor (step 8). */

/* ── Blog · lilac · Nib ───────────────────────────────────────── */
export function BlogSection({ d }: { d: HomeData }) {
  const s = useSec();
  return (
    <Band tone="lilac" pattern="pat-blog" className="pad" aria-labelledby="blog-title" tail={{}}>
      <div className="shell">
        <div className={`grid items-end gap-8 md:grid-cols-[1fr_auto] ${s.char("nib").swap}`}>
          <div style={s.alignStyle}>
            <Heading id="blog-title" name={<Txt slot="name" def="Blog" />} tagline={<Txt slot="tagline" copyKey="home.blog.title" def={d.copy["home.blog.title"]} />} />
            <Txt as="p" slot="text" copyKey="home.latest.line" def={d.copy["home.latest.line"]} className="mt-4 block max-w-[420px]" />
            <div className="mt-7 flex flex-wrap gap-3">
              <Btn slot="main" def={{ label: "All posts", href: "/blog", style: "main" }} />
            </div>
          </div>
          <SecCharacter d="nib" className="w-[150px] justify-self-end md:w-[170px]" />
        </div>
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {d.posts.slice(0, 3).map((p, i) => (
            <li key={p.slug}>
              <PostCard p={p} i={i} />
            </li>
          ))}
        </ul>
      </div>
    </Band>
  );
}

/* ── Automations · mint · Cog sitting on the list ─────────────── */
export function AutomationsSection({ d }: { d: HomeData }) {
  const s = useSec();
  return (
    <Band tone="mint" pattern="pat-automations" className="pad" aria-labelledby="auto-title" tail={{ side: "right", flip: true }}>
      <div className="shell">
        <div className={`grid items-end gap-6 md:grid-cols-[1fr_auto] ${s.char("cog-sitting").swap}`}>
          <div className="pt-6" style={s.alignStyle}>
            <Heading id="auto-title" name={<Txt slot="name" def="Automations" />} tagline={<Txt slot="tagline" copyKey="home.automations.title1" def={d.copy["home.automations.title1"]} />} />
            <Txt as="p" slot="text" copyKey="home.automations.text" def={d.copy["home.automations.text"]} className="mt-4 block max-w-[420px]" />
          </div>
          {/* Cog sits on the edge of the list */}
          <SecCharacter d="cog-sitting" className="relative z-[1] -mb-[52px] w-[150px] justify-self-end md:mr-16 md:w-[170px]" />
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
    </Band>
  );
}

/* ── AI in Marketing · blue · Zed ─────────────────────────────── */
export function AiSection({ d }: { d: HomeData }) {
  const s = useSec();
  return (
    <Band tone="blue" pattern="pat-ai" className="pad" aria-labelledby="ai-title" tail={{}}>
      <div className={`shell grid items-center gap-10 md:grid-cols-[0.9fr_1.1fr] ${s.char("zed").swap}`}>
        <SecCharacter d="zed" className="mx-auto w-[200px] md:w-[260px]" />
        <div style={s.alignStyle}>
          <Heading id="ai-title" name={<Txt slot="name" def="AI in Marketing" />} tagline={<Txt slot="tagline" def="We come in peace. And prompts." />} />
          <Txt as="p" slot="text" copyKey="home.ai.text" def={d.copy["home.ai.text"]} className="mt-4 block max-w-[420px]" />
          <ul className="mt-6 grid gap-3 text-indigo">
            {d.aiEdge.slice(0, 3).map((a) => (
              <li key={a.slug}>
                <AiEdgeRow a={a} />
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <Btn slot="main" def={{ label: "All experiments", href: "/ai-in-marketing", style: "main" }} />
          </div>
        </div>
      </div>
    </Band>
  );
}

/* ── Templates · pink · Copycat ───────────────────────────────── */
export function TemplatesSection({ d }: { d: HomeData }) {
  const s = useSec();
  return (
    <Band tone="pink" pattern="pat-templates" className="pad" aria-labelledby="tpl-title" tail={{ side: "right", flip: true }}>
      <div className="shell">
        <div className={`grid items-end gap-8 md:grid-cols-[1fr_auto] ${s.char("copycat").swap}`}>
          <div style={s.alignStyle}>
            <Heading id="tpl-title" name={<Txt slot="name" def="Templates" />} tagline={<Txt slot="tagline" def="Go on. Copy it." />} />
            <Txt as="p" slot="text" copyKey="home.templates.text" def={d.copy["home.templates.text"]} className="mt-4 block max-w-[420px]" />
          </div>
          <SecCharacter d="copycat" className="w-[150px] justify-self-end md:w-[170px]" />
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
    </Band>
  );
}

/* ── Masterclasses · yellow · Miss Deck ───────────────────────── */
export function MasterclassSection({ d }: { d: HomeData }) {
  const s = useSec();
  return (
    <Band tone="yellow" pattern="pat-masterclasses" className="pad" aria-labelledby="mc-title">
      <div className={`shell grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr] ${s.char("miss-deck").swap}`}>
        <div style={s.alignStyle}>
          <Heading id="mc-title" name={<Txt slot="name" def="Masterclasses" />} tagline={<Txt slot="tagline" def="Cameras optional. Questions not." />} />
          <Txt as="p" slot="text" copyKey="home.masterclass.text" def={d.copy["home.masterclass.text"]} className="mt-4 block max-w-[420px]" />
          <div className="mt-7 max-w-[420px]">
            <NewsletterForm location="masterclass_waitlist" source="masterclass_waitlist" button="Tell me first" success="You're on the list. Miss Deck will take attendance." />
          </div>
        </div>
        <SecCharacter d="miss-deck" className="mx-auto w-[190px] md:w-[230px]" />
      </div>
    </Band>
  );
}

/* ── Newsletter · lilac · Kabu (round 2: its own full section) ── */
export function NewsletterSection({ d }: { d: HomeData }) {
  const s = useSec();
  return (
    <Band tone="lilac" pattern="pat-newsletter" className="pad" aria-labelledby="nl-title" tail={{ side: "right", flip: true }}>
      <div className={`shell grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr] ${s.char("kabu").swap}`}>
        <div style={s.alignStyle}>
          <Heading id="nl-title" name={<Txt slot="name" def="Newsletter" />} tagline={<Txt slot="tagline" copyKey="home.newsletter.title1" def={d.copy["home.newsletter.title1"]} />} />
          <Txt as="p" slot="text" copyKey="home.newsletter.text" def={d.copy["home.newsletter.text"]} className="mt-4 block max-w-[460px]" />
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
        <SecCharacter d="kabu" className="mx-auto w-[170px] md:w-[220px]" />
      </div>
    </Band>
  );
}

/* ── Book a Call · mint · Tring, with the month calendar on a white card ── */
export function CallSection({ d }: { d: HomeData }) {
  const s = useSec();
  return (
    <Band tone="mint" pattern="pat-call" className="pad" aria-labelledby="call-title">
      <div className={`shell grid items-start gap-10 lg:grid-cols-[0.8fr_1.2fr] ${s.char("tring").swap}`}>
        <div style={s.alignStyle}>
          <Heading id="call-title" name={<Txt slot="name" def="Book a Call" />} tagline={<Txt slot="tagline" copyKey="home.call.title1" def={d.copy["home.call.title1"]} />} />
          <Txt as="p" slot="text" copyKey="home.call.text" def={d.copy["home.call.text"]} className="mt-4 block max-w-[420px]" />
          <SecCharacter d="tring" className="mt-8 w-[150px] md:w-[190px]" />
        </div>
        <LazyBooking />
      </div>
    </Band>
  );
}

/* ── About · off-white · no character ─────────────────────────── */
export function AboutSection({ d }: { d: HomeData }) {
  const s = useSec();
  const photo = d.photos[0];
  return (
    <Band tone="offwhite" className="pad" aria-labelledby="about-title">
      <div className="shell grid items-center gap-10 md:grid-cols-[auto_1fr]">
        <div className="soft relative grid aspect-square w-full max-w-[300px] place-items-center overflow-hidden bg-lilac">
          {photo ? <img src={photo.src} alt={photo.alt || d.site.owner} className="absolute inset-0 h-full w-full object-cover" /> : <span className="small">Your photo</span>}
        </div>
        <div style={s.alignStyle}>
          <Heading id="about-title" name={<Txt slot="name" def="About" />} tagline={<Txt slot="tagline" copyKey="home.about.title" def={d.copy["home.about.title"]} />} />
          <Txt as="p" slot="text" copyKey="home.behind.text" def={d.copy["home.behind.text"]} className="mt-4 block max-w-[480px]" />
          <div className="mt-7">
            <Btn slot="main" def={{ label: "Read my story", href: "/about", style: "second" }} />
          </div>
        </div>
      </div>
    </Band>
  );
}
