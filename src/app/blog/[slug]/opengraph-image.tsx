import { notFound } from "next/navigation";
import { getPost } from "@/content/blog";
import { plain } from "@/lib/text";
import { posts } from "@/content/blog";
import { ogImage } from "@/lib/og";

export const alt = "Marketers Buffet blog post";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return posts.map((x) => ({ slug: x.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = getPost((await params).slug);
  if (!x) notFound();
  return ogImage({ kicker: x.tag, title: plain(x.title), line: x.hook });
}
