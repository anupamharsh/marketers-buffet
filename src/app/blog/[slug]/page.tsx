import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPost, getPosts, getSite } from "@/lib/server/content";
import { itemMetadata } from "@/lib/server/meta";
import { pickRelated } from "@/components/article/Related";
import { BlogView } from "@/components/pages/ItemViews";
type Props = { params: Promise<{ slug: string }> };
// New posts published from the dashboard work straight away; pages refresh every 5 minutes.
export const revalidate = 300;
export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [p, site] = await Promise.all([getPost((await params).slug), getSite()]);
  if (!p) return {};
  return itemMetadata("blog", p, { authors: [site.owner] });
}
/** Blog post (design 07): Nib header on lilac, contents on the left, 680px reading column, Kabu band at the end. */
export default async function PostPage({ params }: Props) {
  const [p, site, all] = await Promise.all([getPost((await params).slug), getSite(), getPosts()]);
  if (!p) notFound();
  return <BlogView p={p} site={site} related={pickRelated(all, p, (x) => x.tag === p.tag)} />;
}
