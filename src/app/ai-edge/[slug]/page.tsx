import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAiEdge, getAiEdgeList } from "@/lib/server/content";
import { itemMetadata } from "@/lib/server/meta";
import { pickRelated } from "@/components/article/Related";
import { AiEdgeView } from "@/components/pages/ItemViews";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;
export async function generateStaticParams() {
  return (await getAiEdgeList()).map((a) => ({ slug: a.slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getAiEdge((await params).slug);
  return a ? itemMetadata("ai-edge", a) : {};
}
export default async function AiEdgeDetail({ params }: Props) {
  const [a, all] = await Promise.all([getAiEdge((await params).slug), getAiEdgeList()]);
  if (!a) notFound();
  return <AiEdgeView a={a} related={pickRelated(all, a, (x) => x.tag === a.tag)} />;
}
