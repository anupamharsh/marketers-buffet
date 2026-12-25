import { notFound } from "next/navigation";
import { plain } from "@/lib/text";
import { getAutomation, getAutomations } from "@/lib/server/content";
import { shareImage } from "@/lib/og";

export const revalidate = 300;
export const alt = "Marketers Buffet automation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  return (await getAutomations()).map((x) => ({ slug: x.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const x = await getAutomation((await params).slug);
  if (!x) notFound();
  return shareImage({ share: x.share, kicker: "Automation", title: plain(x.name), line: x.what, tone: "mint", character: "cog" });
}
