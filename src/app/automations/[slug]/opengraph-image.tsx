import { notFound } from "next/navigation";
import { getAutomation } from "@/content/automations";
import { plain } from "@/lib/text";
import { automations } from "@/content/automations";
import { ogImage } from "@/lib/og";

export const alt = "Marketers Buffet automation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return automations.map((x) => ({ slug: x.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = getAutomation((await params).slug);
  if (!x) notFound();
  return ogImage({ kicker: "Automation", title: plain(x.name), line: x.what });
}
