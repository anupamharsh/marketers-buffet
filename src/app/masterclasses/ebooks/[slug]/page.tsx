import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEbook, getEbooks, getMasterclass, toPublicEbook } from "@/lib/server/events";
import { CardArt } from "@/components/ui/CardArt";
import { Icon } from "@/components/ui/Icon";
import { TemplatePictures } from "@/components/templates/TemplatePictures";
import { EbookBuy } from "@/components/events/EbookBuy";
import { formatPrice } from "@/lib/text";

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getEbooks()).map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await getEbook((await params).slug);
  if (!e) return {};
  return { title: e.title, description: e.promise, alternates: { canonical: `/masterclasses/ebooks/${e.slug}` }, openGraph: e.cover?.src ? { images: [e.cover.src] } : undefined };
}

/** One e-book (functional spec): cover, chapters, who it's for, sample pages, author, buy. */
export default async function EbookPage({ params }: { params: Promise<{ slug: string }> }) {
  const full = await getEbook((await params).slug);
  if (!full) notFound();
  const e = toPublicEbook(full);
  const related = e.related ? await getMasterclass(e.related) : undefined;
  return (
    <>
      <header className="band on-yellow pattern pat-masterclasses">
        <div className="shell pb-10 pt-28 md:pb-12 md:pt-32">
          <p className="label">
            <Link href="/masterclasses/ebooks" className="link">
              E-books
            </Link>{" "}
            · {e.topic}
          </p>
          <h1 className="h1 mt-3 max-w-[820px]">{e.title}</h1>
          {e.promise ? <p className="lead mt-5 max-w-[620px]">{e.promise}</p> : null}
          <p className="mt-6 font-bold">
            By {e.author}
            {e.pages ? ` · ${e.pages} pages` : ""} · {e.formats.join(", ")}
          </p>
        </div>
      </header>
      <div className="on-offwhite">
        <div className="shell grid gap-12 pb-20 pt-12 md:pt-16 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <div className="grid min-w-0 content-start gap-12">
            <CardArt kind="masterclasses" seed={e.slug} image={e.cover} place="bottom" className="card mx-auto aspect-[2/3] w-full max-w-[400px]" />
            {e.samples.length ? (
              <section>
                <h2 className="h3">Sample pages</h2>
                <TemplatePictures slug={e.slug} pics={e.samples} />
              </section>
            ) : null}
            {e.chapters.length ? (
              <section>
                <h2 className="h3">What&apos;s inside</h2>
                <ol className="mt-5 grid gap-2">
                  {e.chapters.map((c, i) => (
                    <li key={c} className="flex gap-3 rounded-[16px] bg-white p-4">
                      <span className="font-extrabold">{i + 1}.</span>
                      {c}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            {e.whoFor.length ? (
              <section>
                <h2 className="h3">Who it&apos;s for</h2>
                <ul className="mt-5 grid gap-3">
                  {e.whoFor.map((w) => (
                    <li key={w} className="flex gap-3">
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lilac">
                        <Icon name="check" size={14} />
                      </span>
                      {w}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {e.authorBio ? (
              <section>
                <h2 className="h3">About the author</h2>
                <p className="mt-4 whitespace-pre-line">{e.authorBio}</p>
              </section>
            ) : null}
            {related ? (
              <section className="card !bg-white p-6">
                <p className="label">Related masterclass</p>
                <Link href={`/masterclasses/${related.slug}`} className="h4 link mt-2 block">
                  {related.title}
                </Link>
                <p className="mt-1">With {related.guest.name}</p>
              </section>
            ) : null}
          </div>
          <aside className="lg:sticky lg:top-24 lg:self-start" aria-label={e.price === null ? "Download" : "Buy"}>
            <div className="card !bg-white p-6 sm:p-7">
              <p className="h3">{e.price === null ? "Free" : formatPrice(e.price)}</p>
              <p className="mt-1 text-[0.95rem] font-semibold">
                {e.formats.join(", ")}
                {e.pages ? ` · ${e.pages} pages` : ""}
              </p>
              <div className="mt-5">{e.hasFile ? <EbookBuy slug={e.slug} title={e.title} price={e.price} /> : <p>Coming soon.</p>}</div>
              {e.watermark ? <p className="mt-4 text-[0.85rem]">Each copy carries the buyer&apos;s email at the foot of the page.</p> : null}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
