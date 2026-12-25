import type { ReactNode } from "react";
import { SECTIONS, type SectionInfo } from "@/content/site";
import { Character } from "@/components/brand/Character";
import { Tail } from "./Tail";

/**
 * Round 2 headings: the section name, then the tagline (the joke line), then the copy.
 * H1 for a page's own name, H2 for a section name on the homepage.
 */
export function Heading({ as = "h2", id, name, tagline, className = "" }: { as?: "h1" | "h2"; id?: string; name: ReactNode; tagline?: ReactNode; className?: string }) {
  const H = as;
  return (
    <div className={className}>
      <H id={id} className={as === "h1" ? "h-page" : "h-section"}>
        {name}
      </H>
      {tagline ? <p className="tagline mt-3">{tagline}</p> : null}
    </div>
  );
}

/** Round 2: each section's background pattern (globals.css .pat-*). */
const PATTERNS: Record<string, string> = {
  blog: "pat-blog",
  automations: "pat-automations",
  "ai-edge": "pat-ai",
  templates: "pat-templates",
  masterclasses: "pat-masterclasses",
  newsletter: "pat-newsletter",
  "book-a-call": "pat-call",
};

/**
 * Page header for each section (design 08): flat section colour, the page name,
 * the tagline, one intro line, the section's character on the right.
 * `title` overrides the tagline (it comes from the admin's site text).
 */
export function SectionHeader({
  section,
  title,
  intro,
  children,
  tail = true,
}: {
  section: keyof typeof SECTIONS | SectionInfo;
  title?: ReactNode;
  intro?: ReactNode;
  children?: ReactNode;
  tail?: boolean;
}) {
  const s = typeof section === "string" ? SECTIONS[section] : section;
  const pat = PATTERNS[s.key];
  return (
    <header className={`band on-${s.tone}${pat ? ` pattern ${pat}` : ""}`}>
      <div className="shell grid items-center gap-8 pb-12 pt-28 md:grid-cols-[1fr_auto] md:pb-14 md:pt-32">
        <div className="max-w-[640px]">
          <Heading as="h1" name={s.label} tagline={title ?? s.title} />
          <p className="mt-5 max-w-[420px]">{intro ?? s.intro}</p>
          {children ? <div className="mt-7">{children}</div> : null}
        </div>
        <div className="w-[150px] justify-self-end sm:w-[190px] md:w-[210px]">
          <Character id={s.character} />
        </div>
      </div>
      {tail ? <Tail tone={s.tone} /> : null}
    </header>
  );
}

/** Plain header for utility pages (sign in, account, legal): off-white, label, heading, optional line. */
export function PageHeader({ label, title, intro, children }: { label: string; title: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="band on-offwhite">
      <div className="shell pb-10 pt-28 md:pb-12 md:pt-32">
        <p className="label">{label}</p>
        <h1 className="h1 mt-2 max-w-[820px]">{title}</h1>
        {intro ? <p className="mt-5 max-w-[520px]">{intro}</p> : null}
        {children ? <div className="mt-6">{children}</div> : null}
      </div>
    </header>
  );
}
