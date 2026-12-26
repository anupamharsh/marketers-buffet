import type { Metadata } from "next";
import { BLOG_TAGS } from "@/content/types";
import { bodyText } from "@/content";
import { plain } from "@/lib/text";
import { getPosts } from "@/lib/server/content";
import { EditablePage } from "@/components/page/EditablePage";
import { SECTIONS } from "@/content/site";
import { HEADER_LOOK } from "@/content/page-layout";
import { FilterGrid } from "@/components/lists/FilterGrid";
import { PageEnd } from "@/components/article/PageEnd";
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
    <EditablePage
      page="blog"
      header={{ info: SECTIONS["blog"], pattern: HEADER_LOOK["blog"].pattern }}
      slots={{
        list: (
          <section className="on-offwhite pad" aria-label="Posts">
        <div className="shell">
          <FilterGrid
            kind="blog"
            searchLabel="Search the blog"
            label="Filter posts by type"
            param="tag"
            filters={BLOG_TAGS.map((t) => ({ value: t, label: t }))}
            items={all.map((p, i) => ({
              id: p.slug,
              facets: [p.tag],
              text: `${plain(p.title)} ${p.hook} ${p.tag} ${bodyText(p)}`,
              node: <PostCard p={p} i={i} h={2} meta />,
            }))}
            empty="Nothing here yet. Nib is on it. Probably at 1 am."
          />
        </div>
      </section>
        ),
        end: <PageEnd kind="blog" slug="index" />,
      }}
    />
  );
}
