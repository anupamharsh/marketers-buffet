import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTemplate, getTemplates } from "@/lib/server/content";
import { formatPrice } from "@/lib/text";
import { Character } from "@/components/brand/Character";
import { FaceArt, type ArtTone } from "@/components/ui/FaceArt";
import { FormatPill } from "@/components/ui/Pills";
import { BookmarkButton } from "@/components/ui/BookmarkButton";
import { Icon } from "@/components/ui/Icon";
import { TemplateAction } from "@/components/templates/TemplateAction";
import { TrackView } from "@/components/article/TrackView";
import { Related } from "@/components/article/Related";
import { TemplateCard } from "@/components/cards";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;
export async function generateStaticParams() {
  return (await getTemplates()).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTemplate((await params).slug);
  if (!t) return {};
  return {
    title: t.name,
    description: t.what,
    alternates: { canonical: `/templates/${t.slug}` },
    openGraph: { title: t.name, description: t.what },
  };
}

const PREVIEW_TONES: ArtTone[] = ["lilac", "mint", "yellow", "orange"];

/** Template page: Copycat header on pink, the artwork and previews, a buy box, what's inside and who it's for. */
export default async function TemplatePage({ params }: Props) {
  const [t, templates] = await Promise.all([getTemplate((await params).slug), getTemplates()]);
  if (!t) notFound();
  const free = t.price === null;
  const related = templates.filter((x) => x.slug !== t.slug).slice(0, 3);
  return (
    <>
      <TrackView kind="templates" slug={t.slug} title={t.name} />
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
            <FaceArt seed={t.slug} tone="yellow" image={t.cover.image} className="card aspect-[4/3]" />
            {t.previews.length ? (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Previews from inside">
                {t.previews.slice(0, 4).map((p, i) => (
                  <li key={i}>
                    <FaceArt seed={`${t.slug}-${i}`} tone={PREVIEW_TONES[i % PREVIEW_TONES.length]} image={p.image} className="aspect-[4/3] rounded-[16px] border-[3px] border-indigo" />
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
          </div>

          <aside className="lg:sticky lg:top-8 lg:self-start" aria-label={free ? "Download" : "Buy"}>
            <div className="card !bg-white p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <p className="h2">{free ? "Free" : formatPrice(t.price!)}</p>
                <BookmarkButton kind="templates" slug={t.slug} title={t.name} className="shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]" />
              </div>
              <div className="mt-5">
                <TemplateAction slug={t.slug} name={t.name} price={t.price} />
              </div>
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
