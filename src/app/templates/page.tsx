import type { Metadata } from "next";
import { getTemplates } from "@/lib/server/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { FilterGrid } from "@/components/lists/FilterGrid";
import { PageEnd } from "@/components/article/PageEnd";
import { TemplateCard } from "@/components/cards";

export const metadata: Metadata = {
  title: "Templates",
  description: "Briefs, hooks and playbooks you can lift without the guilt.",
  alternates: { canonical: "/templates" },
};
export const revalidate = 300;

export default async function TemplatesPage() {
  const templates = await getTemplates();
  return (
    <>
      <SectionHeader section="templates" />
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
            items={templates.map((t, i) => ({
              id: t.slug,
              facets: [t.price === null ? "free" : "paid"],
              text: `${t.name} ${t.what} ${t.formats.join(" ")}`,
              node: <TemplateCard t={t} i={i} h={2} />,
            }))}
          />
        </div>
      </section>
      <PageEnd kind="templates" slug="index" />
    </>
  );
}
