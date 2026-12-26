import type { ReactNode } from "react";
import type { Block, Doc, Kind, Pic } from "@/content/types";
import { SECTIONS } from "@/content/site";
import { KIND_PATH } from "@/content";
import { Character } from "@/components/brand/Character";
import { BookmarkButton } from "@/components/ui/BookmarkButton";
import { ItemBody } from "./ItemBody";
import { isArranged } from "@/content/arrange";
import { CardArt } from "@/components/ui/CardArt";
import { ShareBar } from "./ShareBar";
import { TrackView } from "./TrackView";
import { PageEnd } from "./PageEnd";

/**
 * Shared layout for automation and AI in Marketing pages, built like the blog
 * post (design 07): section-colour header with the section's character, then
 * the 680px reading column on off-white, share and save, comments, related,
 * and the Kabu band.
 */
export function DetailPage({
  kind,
  slug,
  title,
  line,
  pills,
  date,
  item,
  preview = false,
  children,
}: {
  kind: "automations" | "ai-edge";
  slug: string;
  title: string;
  line: string;
  pills: ReactNode;
  date: string;
  /** Page text and the optional top picture. */
  item: { doc?: Doc; body?: Block[]; top?: Pic; category?: string; noRules?: boolean };
  /** Private draft preview: no view counting, sharing or comments. */
  preview?: boolean;
  children?: ReactNode;
}) {
  const s = SECTIONS[kind];
  // `page` stays "ai-edge/…" for the numbers already collected; links use the real address.
  const path = `/${kind}/${slug}`;
  const url = `${KIND_PATH[kind]}/${slug}`;
  const k: Kind = kind;
  return (
    <>
      {preview ? null : <TrackView kind={k} slug={slug} title={title} />}
      <article>
        <header className={`band on-${s.tone}`}>
          <div className="shell grid items-end gap-8 pb-10 pt-28 md:grid-cols-[1fr_auto] md:pb-12 md:pt-32">
            <div className="max-w-[820px]">
              <p className="label">{s.label}</p>
              <h1 className="h1 mt-3">{title}</h1>
              <p className="lead mt-5 max-w-[620px]">{line}</p>
              <div className="mt-6 flex flex-wrap items-center gap-2 text-indigo">{pills}</div>
              <p className="label mt-5">{date}</p>
            </div>
            <div className="w-[150px] justify-self-start sm:w-[170px] md:justify-self-end md:w-[210px]">
              <Character id={s.character} />
            </div>
          </div>
        </header>
        <div className="on-offwhite">
          <div className="shell pb-16 pt-12 md:pt-16">
            <div id="article-body" className={isArranged(item.doc) ? "" : "mx-auto max-w-[680px]"}>
              {item.top ? <CardArt kind={k} seed={slug} image={item.top} sizes="(min-width: 768px) 680px, 100vw" className="mx-auto mb-10 aspect-[16/9] w-full max-w-[680px] rounded-[20px]" /> : null}
              <ItemBody item={item} page={path.slice(1)} kind={k} slug={slug} category={item.category} noRules={item.noRules} />
              {preview ? null : <div className="mx-auto max-w-[680px]"><ShareBar title={title} path={url} save={<BookmarkButton kind={k} slug={slug} title={title} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />} /></div>}
            </div>
          </div>
        </div>
      </article>
      {children}
      {preview ? null : <PageEnd kind={k} slug={slug} />}
    </>
  );
}
