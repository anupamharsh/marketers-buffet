import { notFound } from "next/navigation";
import { getTemplate } from "@/content/templates";
import { plain } from "@/lib/text";
import { templates } from "@/content/templates";
import { ogImage } from "@/lib/og";

export const alt = "Marketers Buffet template";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return templates.map((x) => ({ slug: x.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = getTemplate((await params).slug);
  if (!x) notFound();
  return ogImage({ kicker: x.price === null ? "Free template" : "Template", title: plain(x.name), line: x.what });
}
