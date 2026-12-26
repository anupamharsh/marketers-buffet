import type { Metadata } from "next";
import { AI_TAGS } from "@/content/types";
import { TOOLS } from "@/content/tools";
import { bodyText } from "@/content";
import { getAiEdgeList } from "@/lib/server/content";
import { EditablePage } from "@/components/page/EditablePage";
import { SECTIONS } from "@/content/site";
import { HEADER_LOOK } from "@/content/page-layout";
import { FilterGrid } from "@/components/lists/FilterGrid";
import { PageEnd } from "@/components/article/PageEnd";
import { AiEdgeCard } from "@/components/cards";

export const metadata: Metadata = {
  title: "AI in Marketing",
  description: "Real prompts, real outputs, and an honest note on what came out weird.",
  alternates: { canonical: "/ai-in-marketing" },
};
export const revalidate = 300;

export default async function AiEdgePage() {
  const all = await getAiEdgeList();
  return (
    <EditablePage
      page="ai-edge"
      header={{ info: SECTIONS["ai-edge"], pattern: HEADER_LOOK["ai-edge"].pattern }}
      slots={{
        list: (
          <section className="on-offwhite pad" aria-label="AI in Marketing experiments">
        <div className="shell">
          <FilterGrid
            kind="ai-edge"
            searchLabel="Search AI in Marketing"
            label="Filter by type"
            param="tag"
            filters={AI_TAGS.map((t) => ({ value: t, label: t }))}
            items={all.map((a, i) => ({
              id: a.slug,
              facets: [a.tag],
              text: `${a.title} ${a.line} ${a.tools.map((t) => TOOLS[t].label).join(" ")} ${bodyText(a)}`,
              node: <AiEdgeCard a={a} i={i} h={2} />,
            }))}
            empty="Nothing in that category yet. Zed is still testing."
          />
        </div>
      </section>
        ),
        end: <PageEnd kind="ai-edge" slug="index" />,
      }}
    />
  );
}
