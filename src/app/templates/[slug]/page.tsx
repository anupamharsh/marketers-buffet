import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTemplate, getTemplates } from "@/lib/server/content";
import { itemMetadata } from "@/lib/server/meta";
import { TemplateView } from "@/components/pages/ItemViews";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;
export async function generateStaticParams() {
  return (await getTemplates()).map((t) => ({ slug: t.slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTemplate((await params).slug);
  return t ? itemMetadata("templates", t) : {};
}
/** Template page: Copycat header on pink, text above, the cover and pictures, a buy box, what's inside, who it's for, text below. */
export default async function TemplatePage({ params }: Props) {
  const [t, templates] = await Promise.all([getTemplate((await params).slug), getTemplates()]);
  if (!t) notFound();
  return <TemplateView t={t} related={templates.filter((x) => x.slug !== t.slug).slice(0, 3)} />;
}
