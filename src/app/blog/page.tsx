import type { Metadata } from "next";
import Link from "next/link";
import { BLOG_TAGS } from "@/content/types";
import { blocksText } from "@/content";
import { plain } from "@/lib/text";
import { getPosts } from "@/lib/server/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { FilterGrid } from "@/components/lists/FilterGrid";
import { PostCard } from "@/components/cards";

export const metadata: Metadata = {
  title: "Blog",
  description: "Essays, teardowns and quick tips from the week's work.",
  alternates: { canonical: "/blog" },
};
export const revalidate = 300;

export default async function BlogPage() {
  const all = await getPosts();
  return (
    <>
      <SectionHeader section="blog">
        <Link href="/for-you" className="btn btn-main">
          Pick posts for me
        </Link>
      </SectionHeader>
      <section className="on-offwhite pad" aria-label="Posts">
        <div className="shell">
          <FilterGrid
            label="Filter posts by type"
            param="tag"
            searchable
            searchLabel="Search the blog"
            filters={BLOG_TAGS.map((t) => ({ value: t, label: t }))}
            items={all.map((p, i) => ({
              id: p.slug,
              facets: [p.tag],
              text: `${plain(p.title)} ${p.hook} ${p.tag} ${blocksText(p.body)}`,
              node: <PostCard p={p} i={i} h={2} meta />,
            }))}
            empty="Nothing here yet. Nib is on it. Probably at 1 am."
          />
        </div>
      </section>
    </>
  );
}
