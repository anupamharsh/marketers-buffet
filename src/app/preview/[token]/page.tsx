import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { AiEdge, Automation, Post, Template } from "@/content/types";
import { getAiEdgeList, getAutomations, getPosts, getSite, getTemplates, previewItem } from "@/lib/server/content";
import { pickRelated } from "@/components/article/Related";
import { AiEdgeView, AutomationView, BlogView, TemplateView } from "@/components/pages/ItemViews";

/*
 * Private preview of a draft or of unpublished changes (round 2 writing editor):
 * the real page layout with the working copy. Anyone with the link can see it, so the
 * link is long and random, and "New link" in the editor switches the old one off.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false, nocache: true } };

type Props = { params: Promise<{ token: string }> };

export default async function PreviewPage({ params }: Props) {
  const found = await previewItem((await params).token).catch(() => null);
  if (!found) notFound();
  const { kind, item } = found;
  return (
    <>
      <p role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-indigo px-4 py-2 text-[0.9rem] font-extrabold text-white shadow-[0_8px_24px_rgb(26_11_75/0.25)]">
        Preview. Not published yet.
      </p>
      {kind === "blog" ? (
        <BlogView p={item as Post} site={await getSite()} related={pickRelated(await getPosts(), item as Post, (x) => x.tag === (item as Post).tag)} preview />
      ) : kind === "automations" ? (
        <AutomationView a={item as Automation} related={pickRelated(await getAutomations(), item as Automation, () => true)} preview />
      ) : kind === "ai-edge" ? (
        <AiEdgeView a={item as AiEdge} related={pickRelated(await getAiEdgeList(), item as AiEdge, (x) => x.tag === (item as AiEdge).tag)} preview />
      ) : (
        <TemplateView t={item as Template} related={(await getTemplates()).filter((x) => x.slug !== item.slug).slice(0, 3)} preview />
      )}
    </>
  );
}
