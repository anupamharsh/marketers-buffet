import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAutomation, getAutomations } from "@/lib/server/content";
import { itemMetadata } from "@/lib/server/meta";
import { pickRelated } from "@/components/article/Related";
import { AutomationView } from "@/components/pages/ItemViews";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;
export async function generateStaticParams() {
  return (await getAutomations()).map((a) => ({ slug: a.slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getAutomation((await params).slug);
  return a ? itemMetadata("automations", a) : {};
}
export default async function AutomationPage({ params }: Props) {
  const [a, all] = await Promise.all([getAutomation((await params).slug), getAutomations()]);
  if (!a) notFound();
  // Handoff: 3 related automations, no link to templates.
  return <AutomationView a={a} related={pickRelated(all, a, (x) => x.tools.some((t) => a.tools.includes(t)))} />;
}
