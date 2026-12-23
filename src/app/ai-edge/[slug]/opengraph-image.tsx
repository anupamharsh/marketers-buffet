import { notFound } from "next/navigation";
import { getAiEdge } from "@/content/ai-edge";
import { plain } from "@/lib/text";
import { aiEdge } from "@/content/ai-edge";
import { ogImage } from "@/lib/og";

export const alt = "Marketers Buffet AI in marketing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return aiEdge.map((x) => ({ slug: x.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = getAiEdge((await params).slug);
  if (!x) notFound();
  return ogImage({ kicker: x.tag, title: plain(x.title), line: x.line });
}
