"use client";
import type { SectionInfo } from "@/content/site";
import { Heading } from "@/components/ui/SectionHeader";
import { Band, Btn, SecCharacter, Txt, useSec } from "./Section";

/* The ready sections Harsh can add from the page editor, and the section-page header. */

export function ReadyText() {
  const s = useSec();
  return (
    <Band tone="offwhite" className="pad">
      <div className="shell max-w-[860px]" style={s.alignStyle}>
        <Txt as="h2" slot="title" def="A heading for this part" className="h2 block" />
        <Txt as="p" slot="text" def="A few lines about it. Click to change the words." className="mt-4 block max-w-[640px] whitespace-pre-line" />
        <div className="mt-7">
          <Btn slot="main" def={{ label: "Read more", href: "/blog", style: "main" }} />
        </div>
      </div>
    </Band>
  );
}

export function ReadySplit() {
  const s = useSec();
  const c = s.char("buff");
  return (
    <Band tone="lilac" className="pad">
      <div className={`shell grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr] ${c.swap}`}>
        <div style={s.alignStyle}>
          <Txt as="h2" slot="title" def="A heading beside a character" className="h2 block" />
          <Txt as="p" slot="text" def="A few lines about it. Pick the character, its face and its side in the editor." className="mt-4 block max-w-[520px] whitespace-pre-line" />
          <div className="mt-7">
            <Btn slot="main" def={{ label: "Have a look", href: "/templates", style: "main" }} />
          </div>
        </div>
        <SecCharacter d="buff" className="mx-auto w-[170px] md:w-[220px]" />
      </div>
    </Band>
  );
}

export function ReadyCta() {
  const s = useSec();
  return (
    <Band tone="yellow" className="py-14 md:py-16">
      <div className="shell flex flex-col items-center gap-5 text-center" style={s.alignStyle}>
        <Txt as="h2" slot="title" def="One clear line that asks for one thing" className="h2 block max-w-[820px]" />
        <Txt as="p" slot="text" def="A short reason to do it now." className="block max-w-[560px]" />
        <Btn slot="main" def={{ label: "Book a Call", href: "/book-a-call", style: "main" }} />
      </div>
    </Band>
  );
}

export function ReadyQuote() {
  const s = useSec();
  return (
    <Band tone="pink" className="pad">
      <figure className="shell max-w-[900px]" style={s.alignStyle}>
        <Txt as="p" slot="quote" def="“A line worth repeating, said by someone who means it.”" className="block text-[clamp(1.6rem,3.4vw,2.6rem)] font-extrabold leading-[1.2] tracking-[-0.02em]" />
        <figcaption className="mt-5">
          <Txt slot="cite" def="Name, role" className="label" />
        </figcaption>
      </figure>
    </Band>
  );
}

export type HeaderData = { info: SectionInfo; title?: string; intro?: string; titleKey?: string; introKey?: string; pattern?: string };

/** The top of a section page: name, tagline, one line, the section's character. */
export function PageHeaderSection({ h }: { h: HeaderData }) {
  const s = useSec();
  const c = s.char(h.info.character);
  return (
    <Band as="header" tone={h.info.tone} pattern={h.pattern} tail={{}}>
      <div className={`shell grid items-center gap-8 pb-12 pt-28 md:grid-cols-[1fr_auto] md:pb-14 md:pt-32 ${c.swap}`}>
        <div className="max-w-[640px]" style={s.alignStyle}>
          <Heading as="h1" name={<Txt slot="name" def={h.info.label} />} tagline={<Txt slot="tagline" copyKey={h.titleKey} def={h.title ?? h.info.title} />} />
          <Txt as="p" slot="intro" copyKey={h.introKey} def={h.intro ?? h.info.intro} className="mt-5 block max-w-[420px]" />
        </div>
        <SecCharacter d={h.info.character} className="w-[150px] justify-self-end sm:w-[190px] md:w-[210px]" />
      </div>
    </Band>
  );
}
