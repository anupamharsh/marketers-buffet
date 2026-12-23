import type { Metadata } from "next";
import { getCopy, getTemplates } from "@/lib/server/content";
import { PageIntro } from "@/components/ui/PageIntro";
import { FilterGrid } from "@/components/lists/FilterGrid";
import { TemplateCard } from "@/components/cards";

export const metadata: Metadata = {
  title: "Templates and Playbooks",
  description: "The exact templates and playbooks I use for briefs, campaigns and reports. Free and paid.",
  alternates: { canonical: "/templates" },
};

export const revalidate = 300;

export default async function TemplatesPage() {
  const [templates, copy] = await Promise.all([getTemplates(), getCopy()]);
  return (
    <>
      <PageIntro label="Templates" lead="Templates and" tail="Playbooks">
        {copy["home.templates.text"]}
      </PageIntro>
      <section className="shell pb-24" aria-label="Templates">
        <FilterGrid
          label="Filter by price"
          param="price"
          filters={[
            { value: "free", label: "Free" },
            { value: "paid", label: "Paid" },
          ]}
          items={templates.map((t) => ({
            id: t.slug,
            facets: [t.price === null ? "free" : "paid"],
            text: `${t.name} ${t.what} ${t.formats.join(" ")}`,
            node: <TemplateCard t={t} h={2} />,
          }))}
        />
      </section>
    </>
  );
}
