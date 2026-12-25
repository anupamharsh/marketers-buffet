import type { AiEdge, Automation, Post, Template } from "@/content/types";
import type { SiteInfo } from "@/lib/server/content";
import { postMinutes } from "@/content";
import { formatDate, formatPrice, plain } from "@/lib/text";
import { Character } from "@/components/brand/Character";
import { BookmarkButton } from "@/components/ui/BookmarkButton";
import { CardArt } from "@/components/ui/CardArt";
import { FormatPill, TagPill, ToolPill } from "@/components/ui/Pills";
import { Icon } from "@/components/ui/Icon";
import { Body, Doc, bodyHeadings } from "@/components/article/Doc";
import { Toc } from "@/components/article/Toc";
import { ShareBar } from "@/components/article/ShareBar";
import { Comments } from "@/components/article/Comments";
import { TrackView } from "@/components/article/TrackView";
import { Related } from "@/components/article/Related";
import { EndBand } from "@/components/article/EndBand";
import { DetailPage } from "@/components/article/DetailPage";
import { AiEdgeCard, AutomationCard, PostCard, TemplateCard, dateLine } from "@/components/cards";
import { TemplateAction } from "@/components/templates/TemplateAction";

/*
 * The page for one item, shared by the live page and the private draft preview
 * (/preview/<link>), so a preview looks exactly like the page will.
 * `preview` leaves out view counting, comments and saving.
 */

export function BlogView({ p, site, related, preview = false }: { p: Post; site: SiteInfo; related: Post[]; preview?: boolean }) {
  const title = plain(p.title);
  const toc = bodyHeadings(p);
  return (
    <>
      {preview ? null : <TrackView kind="blog" slug={p.slug} title={title} />}
      <article>
        <header className="band on-lilac">
          <div className="shell grid items-end gap-8 pb-10 pt-28 md:grid-cols-[1fr_auto] md:pb-12 md:pt-32">
            <div className="max-w-[820px]">
              <p className="label">
                {p.tag}, {postMinutes(p)} min read
              </p>
              <h1 className="h1 mt-3">{p.title}</h1>
              <p className="label mt-5">
                By {site.owner} · {dateLine(p.date)}
              </p>
            </div>
            <div className="w-[150px] justify-self-start sm:w-[170px] md:justify-self-end md:w-[210px]">
              <Character id="nib" />
            </div>
          </div>
        </header>
        <div className="on-offwhite">
          <div className="shell grid gap-12 pb-16 pt-12 md:pt-16 lg:grid-cols-[200px_minmax(0,680px)] lg:gap-[clamp(48px,5vw,64px)]">
            <aside className="lg:pt-1">
              <Toc items={toc} />
            </aside>
            <div id="article-body" className="min-w-0">
              {p.top ? (
                <div className="mb-10 max-w-[680px] overflow-hidden rounded-[20px]">
                  <TopPicture pic={p.top} />
                </div>
              ) : null}
              <p className="reading !text-[clamp(1.1875rem,1.9vw,1.375rem)] !leading-[1.55]">{p.hook}</p>
              {p.takeaways.some(Boolean) ? (
                <aside aria-labelledby="takeaways" className="mt-8 max-w-[680px] rounded-[20px] border border-indigo/14 bg-white p-5 sm:p-6">
                  <h2 id="takeaways" className="label">
                    Key takeaways
                  </h2>
                  <ol className="mt-3 grid gap-2.5">
                    {p.takeaways.filter(Boolean).map((t, i) => (
                      <li key={i} className="flex gap-3 text-[1rem] leading-relaxed">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-yellow text-[0.8rem] font-extrabold">{i + 1}</span>
                        {t}
                      </li>
                    ))}
                  </ol>
                </aside>
              ) : null}
              <div className="mt-10">
                <Body item={p} page={`blog/${p.slug}`} />
              </div>
              {preview ? null : (
                <div className="max-w-[680px]">
                  <ShareBar title={title} path={`/blog/${p.slug}`} save={<BookmarkButton kind="blog" slug={p.slug} title={title} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />} />
                  <Comments kind="blog" slug={p.slug} />
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
      <Related title="Read next" tone="lilac">
        {related.map((r, i) => (
          <PostCard key={r.slug} p={r} i={i} meta />
        ))}
      </Related>
      <EndBand />
    </>
  );
}

/** The optional 16:9 top picture, with its important spot kept in view. */
function TopPicture({ pic }: { pic: NonNullable<Post["top"]> }) {
  return (
    <div className="relative aspect-[16/9]">
      <CardArt kind="blog" seed="top" image={pic} sizes="(min-width: 768px) 680px, 100vw" className="absolute inset-0" />
    </div>
  );
}

export function AutomationView({ a, related, preview = false }: { a: Automation; related: Automation[]; preview?: boolean }) {
  return (
    <DetailPage
      kind="automations"
      slug={a.slug}
      title={a.name}
      line={a.what}
      date={formatDate(a.date)}
      item={a}
      preview={preview}
      pills={a.tools.map((t) => (
        <ToolPill key={t} id={t} />
      ))}
    >
      <Related title="More automations" tone="mint">
        {related.map((r, i) => (
          <AutomationCard key={r.slug} a={r} i={i} />
        ))}
      </Related>
    </DetailPage>
  );
}

export function AiEdgeView({ a, related, preview = false }: { a: AiEdge; related: AiEdge[]; preview?: boolean }) {
  return (
    <DetailPage
      kind="ai-edge"
      slug={a.slug}
      title={a.title}
      line={a.line}
      date={formatDate(a.date)}
      item={a}
      preview={preview}
      pills={
        <>
          <TagPill tone="dark">{a.tag}</TagPill>
          {a.tools.map((t) => (
            <ToolPill key={t} id={t} />
          ))}
        </>
      }
    >
      <Related title="Try these next" tone="blue">
        {related.map((r, i) => (
          <AiEdgeCard key={r.slug} a={r} i={i} />
        ))}
      </Related>
    </DetailPage>
  );
}

export function TemplateView({ t, related, preview = false }: { t: Template; related: Template[]; preview?: boolean }) {
  const free = t.price === null;
  const previews = t.previews.filter((p) => p.image).slice(0, 6);
  return (
    <>
      {preview ? null : <TrackView kind="templates" slug={t.slug} title={t.name} />}
      <header className="band on-pink">
        <div className="shell grid items-end gap-8 pb-10 pt-28 md:grid-cols-[1fr_auto] md:pb-12 md:pt-32">
          <div className="max-w-[820px]">
            <p className="label">Templates</p>
            <h1 className="h1 mt-3">{t.name}</h1>
            <p className="lead mt-5 max-w-[620px]">{t.what}</p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {t.formats.map((f) => (
                <FormatPill key={f} f={f} />
              ))}
            </div>
          </div>
          <div className="w-[150px] justify-self-start sm:w-[170px] md:justify-self-end md:w-[210px]">
            <Character id="copycat" />
          </div>
        </div>
      </header>
      <div className="on-offwhite">
        <div className="shell grid gap-12 pb-20 pt-12 md:pt-16 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div className="min-w-0">
            {t.docAbove ? (
              <div className="mb-10">
                <Doc doc={t.docAbove} page={`templates/${t.slug}`} />
              </div>
            ) : null}
            <CardArt kind="templates" seed={t.slug} image={t.cover.image} place="bottom" sizes="(min-width: 1024px) 480px, 100vw" className="card mx-auto aspect-[4/5] max-w-[480px]" />
            {previews.length ? (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Pictures from inside">
                {previews.map((p, i) => (
                  <li key={i} className="overflow-hidden rounded-[16px] border border-indigo/14">
                    <div className="relative aspect-[4/5]">
                      <CardArt kind="templates" seed={`${t.slug}-${i}`} image={p.image} sizes="(min-width: 640px) 200px, 50vw" className="absolute inset-0" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-12 grid gap-10 sm:grid-cols-2">
              <section aria-labelledby="inside">
                <h2 id="inside" className="h3">
                  What&apos;s inside
                </h2>
                <ul className="mt-4 grid gap-3">
                  {t.inside.map((x) => (
                    <li key={x} className="flex gap-3 leading-relaxed">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-mint">
                        <Icon name="check" size={14} />
                      </span>
                      {x}
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="who">
                <h2 id="who" className="h3">
                  Who it&apos;s for
                </h2>
                <ul className="mt-4 grid gap-3">
                  {t.whoFor.map((x) => (
                    <li key={x} className="flex gap-3 leading-relaxed">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lilac">
                        <Icon name="user" size={14} />
                      </span>
                      {x}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            {t.docBelow ? (
              <div className="mt-12">
                <Doc doc={t.docBelow} page={`templates/${t.slug}`} />
              </div>
            ) : null}
          </div>
          <aside className="lg:sticky lg:top-24 lg:self-start" aria-label={free ? "Download" : "Buy"}>
            <div className="card !bg-white p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <p className="h2">{free ? "Free" : formatPrice(t.price!)}</p>
                {preview ? null : <BookmarkButton kind="templates" slug={t.slug} title={t.name} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />}
              </div>
              <div className="mt-5">{preview ? <p className="text-[0.95rem] font-semibold">Buying and downloading work on the live page.</p> : <TemplateAction slug={t.slug} name={t.name} price={t.price} />}</div>
            </div>
          </aside>
        </div>
      </div>
      <Related title="More to copy" tone="pink">
        {related.map((r, i) => (
          <TemplateCard key={r.slug} t={r} i={i} />
        ))}
      </Related>
    </>
  );
}

