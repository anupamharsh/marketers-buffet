import type { AiEdge, Automation, Post, Template } from "@/content/types";
import type { SiteInfo } from "@/lib/server/content";
import { postMinutes } from "@/content";
import { formatDate, formatPrice, plain } from "@/lib/text";
import { needsOf, PAGE_FAQ, USE_RULES } from "@/content/template-shop";
import { Faq } from "@/components/ui/Faq";
import { TemplatePictures } from "@/components/templates/TemplatePictures";
import { Character } from "@/components/brand/Character";
import { BookmarkButton } from "@/components/ui/BookmarkButton";
import { CardArt } from "@/components/ui/CardArt";
import { FormatPill, TagPill, ToolPill } from "@/components/ui/Pills";
import { Icon } from "@/components/ui/Icon";
import { bodyHeadings } from "@/components/article/Doc";
import { isArranged } from "@/content/arrange";
import { ItemBody } from "@/components/article/ItemBody";
import { Toc } from "@/components/article/Toc";
import { ShareBar } from "@/components/article/ShareBar";
import { TrackView } from "@/components/article/TrackView";
import { Related } from "@/components/article/Related";
import { PageEnd } from "@/components/article/PageEnd";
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
  // An arranged post uses the full page width; the contents list goes above the text.
  const arr = isArranged(p.doc);
  const narrow = arr ? "mx-auto max-w-[680px]" : "";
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
          <div className={arr ? "shell grid gap-10 pb-16 pt-12 md:pt-16" : "shell grid gap-12 pb-16 pt-12 md:pt-16 lg:grid-cols-[200px_minmax(0,680px)] lg:gap-[clamp(48px,5vw,64px)]"}>
            <aside className={arr ? `${narrow} w-full` : "lg:pt-1"}>
              <Toc items={toc} />
            </aside>
            <div id="article-body" className={arr ? "min-w-0" : "stk-no-left min-w-0"}>
              <div className={narrow}>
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
              </div>
              <div className="mt-10">
                <ItemBody item={p} page={`blog/${p.slug}`} kind="blog" slug={p.slug} category={p.tag} noRules={p.noRules} />
              </div>
              {preview ? null : (
                <div className={`max-w-[680px] ${narrow}`}>
                  <ShareBar title={title} path={`/blog/${p.slug}`} save={<BookmarkButton kind="blog" slug={p.slug} title={title} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />} />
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
      {preview ? null : <PageEnd kind="blog" slug={p.slug} />}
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
      item={{ ...a, category: a.tag }}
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

/** A list block on the template page: a heading and lines with a round icon. */
function ListBlock({ id, title, items, icon, tone }: { id: string; title: string; items: string[]; icon: "check" | "user" | "x" | "bolt"; tone: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="h3">
        {title}
      </h2>
      <ul className="mt-4 grid gap-3">
        {items.map((x) => (
          <li key={x} className="flex gap-3 leading-relaxed">
            <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${tone}`}>
              <Icon name={icon} size={14} />
            </span>
            {x}
          </li>
        ))}
      </ul>
    </section>
  );
}

const ytId = (u: string) => u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1] ?? null;

/**
 * The page for one template (round 2 "The page for one template"): pictures that open
 * full size, a buy box that stays in view, the written parts, what's inside, who it's
 * for and who should skip it, how to use it, what you need, what you may do with it,
 * version history, questions, related templates and a post on the same topic.
 * Reviews come once there are real ones.
 */
export function TemplateView({ t, related, post, preview = false }: { t: Template; related: Template[]; post?: Post | null; preview?: boolean }) {
  const free = t.price === null;
  const pics = t.previews.flatMap((p) => (p.image ? [p.image] : [])).slice(0, 6);
  const page = `templates/${t.slug}`;
  const facts = [
    ["Format", t.formats.join(", ")],
    ["Type", t.type],
    ["Size", t.pages],
    ["Version", t.version],
    ["Last updated", t.updated ? formatDate(t.updated) : undefined],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  const yt = t.video ? ytId(t.video) : null;
  return (
    <>
      {preview ? null : <TrackView kind="templates" slug={t.slug} title={t.name} />}
      <header className="band on-pink">
        <div className="shell grid items-end gap-8 pb-10 pt-28 md:grid-cols-[1fr_auto] md:pb-12 md:pt-32">
          <div className="max-w-[820px]">
            <p className="label">Templates{t.type ? ` · ${t.type}` : ""}</p>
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
          <div className="grid min-w-0 content-start gap-12">
            <div>
              <CardArt kind="templates" seed={t.slug} image={t.cover.image} sizes="(min-width: 1024px) 480px, 100vw" className="card mx-auto aspect-[4/5] max-w-[480px]" />
              <TemplatePictures slug={t.slug} pics={pics} />
              {!free && t.sample ? (
                <a href={t.sample.url} target="_blank" rel="noopener" className="btn btn-second mt-4">
                  <Icon name="download" size={16} /> {t.sample.label}
                </a>
              ) : null}
            </div>
            {t.docAbove ? <ItemBody doc={t.docAbove} page={page} kind="templates" slug={t.slug} noRules /> : null}
            <ListBlock id="inside" title="What's inside" items={t.inside} icon="check" tone="bg-mint" />
            <div className="grid gap-10 sm:grid-cols-2">
              <ListBlock id="who" title="Who it's for" items={t.whoFor} icon="user" tone="bg-lilac" />
              <ListBlock id="skip" title="Who should skip it" items={t.skip ?? []} icon="x" tone="bg-pink" />
            </div>
            {t.steps?.length || t.video ? (
              <section aria-labelledby="how">
                <h2 id="how" className="h3">
                  How to use it
                </h2>
                {t.steps?.length ? (
                  <ol className="mt-4 grid gap-3">
                    {t.steps.map((x, i) => (
                      <li key={x} className="card flex gap-4 !bg-white p-4">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-yellow text-[0.9rem] font-extrabold">{i + 1}</span>
                        <span className="leading-relaxed">{x}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {yt ? (
                  <div className="relative mt-4 aspect-video overflow-hidden rounded-[20px]">
                    <iframe src={`https://www.youtube-nocookie.com/embed/${yt}`} title={`How to use ${t.name}`} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" className="absolute inset-0 h-full w-full" />
                  </div>
                ) : t.video ? (
                  <video src={t.video} controls preload="metadata" className="mt-4 w-full rounded-[20px]" aria-label={`How to use ${t.name}`} />
                ) : null}
              </section>
            ) : null}
            <ListBlock id="needs" title="What you need" items={needsOf(t)} icon="bolt" tone="bg-paleyellow" />
            {t.docBelow ? <ItemBody doc={t.docBelow} page={page} kind="templates" slug={t.slug} category={t.type} noRules={t.noRules} /> : null}
            <section aria-labelledby="rules">
              <h2 id="rules" className="h3">
                What you may do with it
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="card !bg-mint p-5">
                  <p className="label">Yes</p>
                  <ul className="mt-2 grid gap-1.5">
                    {USE_RULES.yes.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
                <div className="card !bg-pink p-5">
                  <p className="label">No</p>
                  <ul className="mt-2 grid gap-1.5">
                    {USE_RULES.no.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
            {t.changes?.length ? (
              <section aria-labelledby="versions">
                <h2 id="versions" className="h3">
                  Version history
                </h2>
                <p className="mt-2 text-[0.95rem] font-semibold">{free ? "Download again any time for the newest version." : "Bought it once? Every update is free, in My library."}</p>
                <ol className="mt-4 grid gap-2">
                  {t.changes.map((c) => (
                    <li key={`${c.date}${c.note}`} className="card flex flex-wrap gap-x-4 gap-y-1 !bg-white p-4">
                      <span className="font-extrabold">
                        {formatDate(c.date)}
                        {c.version ? ` · v${c.version}` : ""}
                      </span>
                      <span>{c.note}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            <section aria-labelledby="tq">
              <h2 id="tq" className="h3">
                Questions
              </h2>
              <Faq items={PAGE_FAQ(t)} className="mt-4" />
            </section>
          </div>
          <aside className="lg:sticky lg:top-24 lg:self-start" aria-label={free ? "Download" : "Buy"}>
            <div className="card !bg-white p-6 sm:p-7">
              <p className="h4">{t.name}</p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="h2">{free ? "Free" : formatPrice(t.price!)}</p>
                {preview ? null : <BookmarkButton kind="templates" slug={t.slug} title={t.name} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />}
              </div>
              {facts.length ? (
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-y border-indigo/10 py-4 text-[0.95rem]">
                  {facts.map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="font-semibold">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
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
      {post ? (
        <section className="band on-lilac pad" aria-labelledby="post-title">
          <div className="shell grid items-center gap-8 md:grid-cols-[1fr_1fr]">
            <div>
              <p className="label">On the same topic</p>
              <h2 id="post-title" className="h2 mt-2">
                From the blog
              </h2>
            </div>
            <PostCard p={post} meta />
          </div>
        </section>
      ) : null}
      {preview ? null : <PageEnd kind="templates" slug={t.slug} />}
    </>
  );
}
