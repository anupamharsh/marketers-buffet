import type { Metadata } from "next";
import Link from "next/link";
import { getTemplates } from "@/lib/server/content";
import { templateCounts } from "@/lib/server/shop";
import { TEMPLATE_TYPES, type Format } from "@/content/types";
import { HOW_IT_WORKS, LIST_FAQ, updatedLine } from "@/content/template-shop";
import { formatPrice } from "@/lib/text";
import { EditablePage } from "@/components/page/EditablePage";
import { SECTIONS } from "@/content/site";
import { HEADER_LOOK } from "@/content/page-layout";
import { CardArt } from "@/components/ui/CardArt";
import { FilterGrid } from "@/components/lists/FilterGrid";
import { PageEnd } from "@/components/article/PageEnd";
import { Faq } from "@/components/ui/Faq";
import { TemplateCard } from "@/components/cards";

export const metadata: Metadata = {
  title: "Templates",
  description: "Briefs, hooks and playbooks you can lift without the guilt.",
  alternates: { canonical: "/templates" },
};
export const revalidate = 300;

const FORMATS: Format[] = ["PDF", "Docs", "Sheets", "Notion", "Canva", "ZIP"];

/**
 * Templates shop (round 2): search, filters (free or paid, type, format) and sorting,
 * one wide featured template, all templates, how it works, questions, then the page end.
 * Bundles and reviews are left out until there are three paid templates and three real reviews.
 */
export default async function TemplatesPage() {
  const [templates, counts] = await Promise.all([getTemplates(), templateCounts()]);
  const featured = templates.find((t) => t.featured) ?? null;
  return (
    <EditablePage
      page="templates"
      header={{ info: SECTIONS["templates"], pattern: HEADER_LOOK["templates"].pattern }}
      slots={{
        list: (
          <section className="on-offwhite pad" aria-label="Templates">
        <div className="shell">
          <FilterGrid
            kind="templates"
            searchLabel="Search templates"
            label="Filter by price"
            param="price"
            filters={[
              { value: "free", label: "Free" },
              { value: "paid", label: "Paid" },
            ]}
            groups={[
              { param: "type", label: "Type", options: TEMPLATE_TYPES.map((t) => ({ value: `type:${t}`, label: t })) },
              { param: "format", label: "Format", options: FORMATS.map((f) => ({ value: `format:${f}`, label: f })) },
            ]}
            sorts={[
              { value: "newest", label: "Newest", key: "newest", dir: "desc" },
              { value: "popular", label: "Most downloaded", key: "popular", dir: "desc" },
              { value: "price-low", label: "Price: low to high", key: "price", dir: "asc" },
              { value: "price-high", label: "Price: high to low", key: "price", dir: "desc" },
            ]}
            featuredId={featured?.slug}
            featured={
              featured ? (
                <article className="card group relative grid overflow-hidden md:grid-cols-[1.1fr_1fr]">
                  <CardArt kind="templates" seed={featured.slug} image={featured.previews.find((p) => p.image)?.image ?? featured.cover.image} sizes="(min-width: 768px) 600px, 100vw" className="aspect-[2/1] md:aspect-auto md:min-h-[320px]" />
                  <div className="flex flex-col justify-center gap-3 p-6 sm:p-8">
                    <p className="label">Featured{featured.type ? ` · ${featured.type}` : ""}</p>
                    <h2 className="h2">
                      <Link href={`/templates/${featured.slug}`} className="after:absolute after:inset-0 after:content-['']">
                        {featured.name}
                      </Link>
                    </h2>
                    <p>{featured.what}</p>
                    <p className="text-[0.95rem] font-semibold">{[featured.formats.join(", "), updatedLine(featured)].filter(Boolean).join(" · ")}</p>
                    <div className="mt-2 flex items-center gap-4">
                      <span className="h3">{featured.price === null ? "Free" : formatPrice(featured.price)}</span>
                      <span className="btn btn-main pointer-events-none" aria-hidden>
                        See inside
                      </span>
                    </div>
                  </div>
                </article>
              ) : undefined
            }
            items={templates.map((t, i) => ({
              id: t.slug,
              facets: [t.price === null ? "free" : "paid", ...(t.type ? [`type:${t.type}`] : []), ...t.formats.map((f) => `format:${f}`)],
              text: `${t.name} ${t.what} ${t.formats.join(" ")}`,
              sort: { newest: t.updated ? Date.parse(t.updated) : -i, popular: counts[t.slug] ?? 0, price: t.price ?? 0 },
              node: <TemplateCard t={t} i={i} h={2} />,
            }))}
            empty="No templates match that. Copycat will see what can be done: ask below."
          />
        </div>
      </section>
        ),
        how: (
          <section className="band on-pink pad" aria-labelledby="how-title">
        <div className="shell">
          <h2 id="how-title" className="h2">
            How it works
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {HOW_IT_WORKS.map((s, i) => (
              <li key={s.title} className="card flex gap-4 !bg-white p-6">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-yellow font-extrabold">{i + 1}</span>
                <span>
                  <span className="h4 block">{s.title}</span>
                  <span className="mt-1 block">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
        ),
        faq: (
          <section className="band on-offwhite pad" aria-labelledby="faq-title">
        <div className="shell">
          <h2 id="faq-title" className="h2">
            Questions people ask
          </h2>
          <Faq items={LIST_FAQ} className="mt-8" />
        </div>
      </section>
        ),
        end: <PageEnd kind="templates" slug="index" />,
      }}
    />
  );
}
