import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPosts, getTemplate, getTemplates } from "@/lib/server/content";
import { words } from "@/lib/server/search";
import type { Post, Template } from "@/content/types";
import { bodyText } from "@/content";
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
  const [t, templates, posts] = await Promise.all([getTemplate((await params).slug), getTemplates(), getPosts()]);
  if (!t) notFound();
  return <TemplateView t={t} related={templates.filter((x) => x.slug !== t.slug).slice(0, 3)} post={postFor(t, posts)} />;
}

/** The blog post that shares the most words with the template (none if nothing in common). */
function postFor(t: Template, posts: Post[]) {
  const mine = new Set(words(`${t.name} ${t.what} ${(t.tags ?? []).join(" ")} ${t.inside.join(" ")}`).filter((w) => w.length > 3));
  let best: { p: Post; n: number } | null = null;
  for (const p of posts) {
    const theirs = new Set(words(`${p.title} ${p.hook} ${p.tag} ${(p.tags ?? []).join(" ")} ${bodyText(p).slice(0, 3000)}`));
    const n = [...mine].filter((w) => theirs.has(w)).length;
    if (n >= 2 && (!best || n > best.n)) best = { p, n };
  }
  return best?.p ?? null;
}
