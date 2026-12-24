/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { AiEdge, Automation, Post, Template } from "@/content/types";
import type { CopyMap } from "@/content/copy";
import type { Photo, SiteInfo } from "@/lib/server/content";
import { Character } from "@/components/brand/Character";
import { Tail } from "@/components/ui/Tail";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { AiEdgeRow, AutomationRows, PostCard, TemplateCard } from "@/components/cards";

/** Everything the homepage shows, loaded once by the page (database first, starter content as fallback). */
export type HomeData = { copy: CopyMap; site: SiteInfo; photos: Photo[]; posts: Post[]; automations: Automation[]; aiEdge: AiEdge[]; templates: Template[] };

/* Section by section, in the order of design 01. Each section: one flat colour,
   5px indigo line below, one character, a dry one-line intro. */

/* ── Blog · lilac · Nib ───────────────────────────────────────── */
export function BlogSection({ d }: { d: HomeData }) {
  return (
    <section className="band on-lilac pad" aria-labelledby="blog-title">
      <div className="shell">
        <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <h2 id="blog-title" className="h2">
              {d.copy["home.blog.title"]}
            </h2>
            <p className="mt-4 max-w-[420px]">{d.copy["home.latest.line"]}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/blog" className="btn btn-main">
                All posts
              </Link>
              <Link href="/for-you" className="btn btn-second">
                Pick posts for me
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
    <section className="band on-mint pad" aria-labelledby="auto-title">
      <div className="shell">
        <div className="grid items-end gap-6 md:grid-cols-[1fr_auto]">
          <div className="pt-6">
            <h2 id="auto-title" className="h2">
              {d.copy["home.automations.title1"]}
            </h2>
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
    <section className="band on-blue pad" aria-labelledby="ai-title">
      <div className="shell grid items-center gap-10 md:grid-cols-[0.9fr_1.1fr]">
        <div className="mx-auto w-[200px] md:w-[260px]">
          <Character id="zed" />
        </div>
        <div>
          <h2 id="ai-title" className="h2">
            We come in peace. And prompts.
          </h2>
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
    <section className="band on-pink pad" aria-labelledby="tpl-title">
      <div className="shell">
        <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <h2 id="tpl-title" className="h2">
              Go on. Copy it.
            </h2>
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
    <section className="band on-yellow pad" aria-labelledby="mc-title">
      <div className="shell grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <h2 id="mc-title" className="h2">
            Cameras optional. Questions not.
          </h2>
          <p className="mt-4 max-w-[420px]">{d.copy["home.masterclass.text"]}</p>
          <div className="mt-7 max-w-[420px]">
            <NewsletterForm location="masterclass_waitlist" button="Tell me first" success="You're on the list. Miss Deck will take attendance." />
          </div>
        </div>
        <div className="mx-auto w-[190px] md:w-[230px]">
          <Character id="miss-deck" />
        </div>
      </div>
    </section>
  );
}

/* ── Newsletter (lilac, left) + Book a call (mint, right) ─────── */
export function NewsletterAndCall({ d }: { d: HomeData }) {
  return (
    <section className="band grid md:grid-cols-2" aria-label="Newsletter and calls">
      <div className="on-lilac pad px-[clamp(20px,4vw,48px)] md:border-r-0">
        <div className="ml-auto max-w-[580px] md:pr-8">
          <div className="w-[120px] md:w-[140px]">
            <Character id="kabu" />
          </div>
          <h2 className="h2 mt-6">{d.copy["home.newsletter.title1"]}</h2>
          <p className="mt-4 max-w-[420px]">{d.copy["home.newsletter.text"]}</p>
          <div className="mt-7 max-w-[420px]">
            <NewsletterForm location="home" />
          </div>
        </div>
      </div>
      <div className="on-mint pad px-[clamp(20px,4vw,48px)]">
        <div className="max-w-[580px] md:pl-8">
          <div className="w-[120px] md:w-[140px]">
            <Character id="tring" />
          </div>
          <h2 className="h2 mt-6">{d.copy["home.call.title1"]}</h2>
          <p className="mt-4 max-w-[420px]">{d.copy["home.call.text"]}</p>
          <div className="mt-7">
            <Link href="/book-a-call" className="btn btn-main">
              Book a call
            </Link>
          </div>
        </div>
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
          <h2 id="about-title" className="h2">
            {d.copy["home.about.title"]}
          </h2>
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

/* ── Top of the footer (homepage only): headline and sticker line. Sits directly on the
   indigo footer. The sticker wall itself goes here in step 2. ── */
export function FooterIntro({ d }: { d: HomeData }) {
  return (
    <section className="on-indigo" aria-labelledby="footer-title">
      <div className="shell grid gap-6 pt-14 md:grid-cols-[1fr_auto] md:items-end md:pt-20">
        <h2 id="footer-title" className="h2">
          {d.copy["home.footer.title"]}
        </h2>
        <p className="max-w-[340px] text-[0.95rem]">{d.copy["home.footer.text"]}</p>
      </div>
    </section>
  );
}
