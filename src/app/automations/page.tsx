import type { Metadata } from "next";
import { TOOLS, type ToolId } from "@/content/tools";
import { bodyText } from "@/content";
import { getAutomations } from "@/lib/server/content";
import { EditablePage } from "@/components/page/EditablePage";
import { SECTIONS } from "@/content/site";
import { HEADER_LOOK } from "@/content/page-layout";
import { FilterGrid } from "@/components/lists/FilterGrid";
import { PageEnd } from "@/components/article/PageEnd";
import { AutomationCard } from "@/components/cards";

export const metadata: Metadata = {
  title: "Automations",
  description: "Small systems that take repeat work off your plate, with the steps written down.",
  alternates: { canonical: "/automations" },
};
export const revalidate = 300;

export default async function AutomationsPage() {
  const all = await getAutomations();
  const used = [...new Set(all.flatMap((a) => a.tools))] as ToolId[];
  return (
    <EditablePage
      page="automations"
      header={{ info: SECTIONS["automations"], pattern: HEADER_LOOK["automations"].pattern }}
      slots={{
        list: (
          <section className="on-offwhite pad" aria-label="Automations">
        <div className="shell">
          <FilterGrid
            kind="automations"
            searchLabel="Search automations"
            label="Filter automations by tool"
            param="tool"
            filters={used.map((t) => ({ value: t, label: TOOLS[t].label }))}
            items={all.map((a, i) => ({
              id: a.slug,
              facets: a.tools,
              text: `${a.name} ${a.what} ${bodyText(a)}`,
              node: <AutomationCard a={a} i={i} h={2} />,
            }))}
            empty="No automations use that tool yet. Cog is asleep."
          />
        </div>
      </section>
        ),
        end: <PageEnd kind="automations" slug="index" />,
      }}
    />
  );
}
