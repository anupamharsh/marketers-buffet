import Link from "next/link";
import type { AiEdge, Automation, Post, Template } from "@/content/types";
import { postMinutes } from "@/content";
import { TOOLS } from "@/content/tools";
import { formatPrice } from "@/lib/text";
import { FaceArt, type ArtTone } from "@/components/ui/FaceArt";
import { BookmarkButton } from "@/components/ui/BookmarkButton";

/* Card shapes from design 01. Cards: off-white, 4px indigo outline, 28px corners.
   The whole card is the link (the title's ::after covers it); the bookmark sits above. */

const ART: ArtTone[] = ["orange", "mint", "yellow", "pink", "lilac", "blue"];
const artFor = (i: number) => ART[i % ART.length];

/** "12 Nov 2026 · 4 min read" (functional spec: date and read time clearly separated) */
export function dateLine(iso: string, minutes?: number) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  return minutes ? `${date} · ${minutes} min read` : date;
}

const cover = (c: { image?: { src: string; alt: string } }) => c.image;
const toolNames = (ids: string[]) => ids.map((t) => TOOLS[t as keyof typeof TOOLS]?.label ?? t).join(", ");

/** Blog post card (homepage Blog section): big face on colour, label, title. */
export function PostCard({ p, i = 0, h = 3, meta = false }: { p: Post; i?: number; h?: 2 | 3; meta?: boolean }) {
  const H = h === 2 ? "h2" : "h3";
  return (
    <article className="card group relative flex h-full flex-col">
      <FaceArt seed={p.slug} tone={artFor(i)} image={cover(p.cover)} className="aspect-[16/9] border-b-4 border-indigo" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="label">{p.tag === "Case study" && /^what if/i.test(p.title) ? "What if" : p.tag}</p>
        <H className="h4 mt-2 text-[1.3rem] leading-[1.2] tracking-[-0.02em]">
          <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {p.title}
          </Link>
        </H>
        {meta ? (
          <div className="mt-auto flex items-center justify-between gap-3 pt-5">
            <span className="small">{dateLine(p.date, postMinutes(p))}</span>
            <BookmarkButton kind="blog" slug={p.slug} title={p.title} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />
          </div>
        ) : null}
      </div>
    </article>
  );
}

/** Automations: rows inside one card (homepage), with tools and "See how it works". */
export function AutomationRows({ items, note }: { items: Automation[]; note?: string }) {
  return (
    <div className="card">
      {note ? <p className="border-b-4 border-indigo bg-yellow px-6 py-5 small">{note}</p> : null}
      <ul>
        {items.map((a, n) => (
          <li key={a.slug} className={`relative grid items-center gap-x-6 gap-y-2 px-6 py-5 sm:grid-cols-[1fr_auto_auto] ${n ? "border-t-4 border-indigo" : ""}`}>
            <h3 className="h4">
              <Link href={`/automations/${a.slug}`} className="after:absolute after:inset-0 after:content-['']">
                {a.name}
              </Link>
            </h3>
            <span className="text-[0.95rem]">{toolNames(a.tools)}</span>
            <span className="btn btn-main btn-sm pointer-events-none hidden sm:inline-flex" aria-hidden>
              See how it works
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Full automation card for the /automations list page. */
export function AutomationCard({ a, i = 0, h = 3 }: { a: Automation; i?: number; h?: 2 | 3 }) {
  const H = h === 2 ? "h2" : "h3";
  return (
    <article className="card group relative flex h-full flex-col">
      <FaceArt seed={a.slug} tone={artFor(i + 1)} image={cover(a.cover)} className="aspect-[16/9] border-b-4 border-indigo" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="label">{toolNames(a.tools)}</p>
        <H className="h4 mt-2 text-[1.3rem] leading-[1.2] tracking-[-0.02em]">
          <Link href={`/automations/${a.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {a.name}
          </Link>
        </H>
        <p className="mt-2 text-[0.95rem]">{a.what}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span className="btn btn-main btn-sm pointer-events-none" aria-hidden>
            See how it works
          </span>
          <BookmarkButton kind="automations" slug={a.slug} title={a.name} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />
        </div>
      </div>
    </article>
  );
}

/** AI in Marketing: a wide row with a small face (homepage, design 01). */
export function AiEdgeRow({ a }: { a: AiEdge }) {
  return (
    <article className="card relative flex items-center gap-4 px-5 py-3.5 sm:gap-5">
      <FaceArt seed={a.slug} tone="offwhite" face={{ mouth: "" }} className="h-11 w-[4.25rem] shrink-0" />
      <div className="min-w-0">
        <h3 className="h4 leading-[1.2]">
          <Link href={`/ai-edge/${a.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {a.title}
          </Link>
        </h3>
        <p className="mt-0.5 text-[0.85rem] font-bold">{toolNames(a.tools)}</p>
      </div>
    </article>
  );
}

/** Full AI in Marketing card for the /ai-edge list page. */
export function AiEdgeCard({ a, i = 0, h = 3 }: { a: AiEdge; i?: number; h?: 2 | 3 }) {
  const H = h === 2 ? "h2" : "h3";
  return (
    <article className="card group relative flex h-full flex-col">
      <FaceArt seed={a.slug} tone={artFor(i + 2)} image={cover(a.cover)} className="aspect-[16/9] border-b-4 border-indigo" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="label">
          {a.tag} · {toolNames(a.tools)}
        </p>
        <H className="h4 mt-2 text-[1.3rem] leading-[1.2] tracking-[-0.02em]">
          <Link href={`/ai-edge/${a.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {a.title}
          </Link>
        </H>
        <p className="mt-2 text-[0.95rem]">{a.line}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span className="small">{dateLine(a.date)}</span>
          <BookmarkButton kind="ai-edge" slug={a.slug} title={a.title} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />
        </div>
      </div>
    </article>
  );
}

/** Template card (homepage Templates section): colour block with name and face, price and Get it below. */
const TPL_TONES: ArtTone[] = ["yellow", "lilac", "mint", "orange", "blue"];
export function TemplateCard({ t, i = 0, h = 3 }: { t: Template; i?: number; h?: 2 | 3 }) {
  const H = h === 2 ? "h2" : "h3";
  const tone = TPL_TONES[i % TPL_TONES.length];
  const onDark = tone === "blue";
  return (
    <article className="card group relative flex h-full flex-col">
      <div className={`relative border-b-4 border-indigo ${onDark ? "text-white" : ""}`}>
        <FaceArt seed={t.slug} tone={tone} image={cover(t.cover)} className="aspect-[4/3]" />
        <H className="h3 absolute left-5 right-5 top-5 sm:left-6 sm:right-6 sm:top-6">
          <Link href={`/templates/${t.slug}`} className="after:absolute after:inset-[-200px] after:content-['']">
            {t.name}
          </Link>
        </H>
      </div>
      <div className="on-offwhite flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <span className="h4">{t.price === null ? "Free" : formatPrice(t.price)}</span>
        <span className="btn btn-main btn-sm pointer-events-none" aria-hidden>
          Get it
        </span>
      </div>
    </article>
  );
}
