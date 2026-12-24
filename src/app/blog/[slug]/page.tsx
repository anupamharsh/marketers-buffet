import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPost, getPosts, getSite } from "@/lib/server/content";
import { postMinutes } from "@/content";
import { plain } from "@/lib/text";
import { Character } from "@/components/brand/Character";
import { BookmarkButton } from "@/components/ui/BookmarkButton";
import { Blocks, headingsOf } from "@/components/article/Blocks";
import { Toc } from "@/components/article/Toc";
import { ShareBar } from "@/components/article/ShareBar";
import { Comments } from "@/components/article/Comments";
import { TrackView } from "@/components/article/TrackView";
import { Related, pickRelated } from "@/components/article/Related";
import { EndBand } from "@/components/article/EndBand";
import { getFits } from "@/lib/server/for-you";
import { PostCard, dateLine } from "@/components/cards";

type Props = { params: Promise<{ slug: string }> };

// New posts published from the dashboard work straight away; pages refresh every 5 minutes.
export const revalidate = 300;
export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [p, site] = await Promise.all([getPost((await params).slug), getSite()]);
  if (!p) return {};
  const title = plain(p.title);
  const description = p.seoDescription ?? p.hook;
  return {
    title,
    description,
    alternates: { canonical: `/blog/${p.slug}` },
    openGraph: { type: "article", title, description, publishedTime: p.date, authors: [site.owner] },
  };
}

/** Blog post (design 07): Nib header on lilac, contents on the left, 680px reading column, Kabu band at the end. */
export default async function PostPage({ params }: Props) {
  const [p, site, all] = await Promise.all([getPost((await params).slug), getSite(), getPosts()]);
  if (!p) notFound();
  const title = plain(p.title);
  const toc = headingsOf(p.body);
  // A pool of 6; the reader's For you answers (if any) choose the best 3.
  const related = pickRelated(all, p, (x) => x.tag === p.tag, 6);
  const fits = await getFits(related.map((r) => `blog:${r.slug}`));
  return (
    <>
      <TrackView kind="blog" slug={p.slug} title={title} />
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
              <p className="reading !text-[clamp(1.1875rem,1.9vw,1.375rem)] !leading-[1.55]">{p.hook}</p>
              {p.takeaways.some(Boolean) ? (
                <aside aria-labelledby="takeaways" className="mt-8 max-w-[680px] rounded-[22px] border-[3px] border-indigo bg-white p-5 sm:p-6">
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
                <Blocks blocks={p.body} page={`blog/${p.slug}`} />
              </div>
              <div className="max-w-[680px]">
                <ShareBar title={title} path={`/blog/${p.slug}`} save={<BookmarkButton kind="blog" slug={p.slug} title={title} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />} />
                <Comments kind="blog" slug={p.slug} />
              </div>
            </div>
          </div>
        </div>
      </article>
      <Related title="Read next" tone="lilac" order={{ keys: related.map((r) => `blog:${r.slug}`), fits }}>
        {related.map((r, i) => (
          <PostCard key={r.slug} p={r} i={i} meta />
        ))}
      </Related>
      <EndBand />
    </>
  );
}
