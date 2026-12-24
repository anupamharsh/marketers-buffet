import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAutomation, getAutomations } from "@/lib/server/content";
import { formatDate } from "@/lib/text";
import { ToolPill } from "@/components/ui/Pills";
import { DetailPage } from "@/components/article/DetailPage";
import { Related, pickRelated } from "@/components/article/Related";
import { AutomationCard } from "@/components/cards";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;
export async function generateStaticParams() {
  return (await getAutomations()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getAutomation((await params).slug);
  if (!a) return {};
  return {
    title: a.name,
    description: a.what,
    alternates: { canonical: `/automations/${a.slug}` },
    openGraph: { type: "article", title: a.name, description: a.what, publishedTime: a.date },
  };
}

export default async function AutomationPage({ params }: Props) {
  const [a, all] = await Promise.all([getAutomation((await params).slug), getAutomations()]);
  if (!a) notFound();
  // Handoff: 3 related automations, no link to templates.
  const related = pickRelated(all, a, (x) => x.tools.some((t) => a.tools.includes(t)));
  return (
    <DetailPage
      kind="automations"
      slug={a.slug}
      title={a.name}
      line={a.what}
      date={formatDate(a.date)}
      cover={a.cover}
      body={a.body}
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
