import { notFound } from "next/navigation";
import { plain } from "@/lib/text";
import { getAiEdge, getAiEdgeList } from "@/lib/server/content";
import { shareImage } from "@/lib/og";

export const revalidate = 300;
export const alt = "Marketers Buffet AI in marketing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  return (await getAiEdgeList()).map((x) => ({ slug: x.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = await getAiEdge((await params).slug);
  if (!x) notFound();
  return shareImage({ share: x.share, kicker: x.tag, title: plain(x.title), line: x.line, tone: "blue", character: "zed" });
}
