import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCopy } from "@/lib/server/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Markdownish } from "@/components/legal/Markdownish";
import { TrackGuide } from "@/components/events/HostForm";
import { SECTIONS } from "@/content/site";
import { HOST_GUIDES } from "@/content/host";

export const revalidate = 300;
export const generateStaticParams = () => HOST_GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = HOST_GUIDES.find((x) => x.slug === slug);
  if (!g) return {};
  const copy = await getCopy();
  return { title: copy[`${g.key}.title`], description: copy[`${g.key}.summary`], alternates: { canonical: `/masterclasses/host/${g.slug}` } };
}

/** One "How hosting works" guide. Its words are in Site text, "Host a masterclass". */
export default async function HostGuide({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = HOST_GUIDES.find((x) => x.slug === slug);
  if (!g) notFound();
  const copy = await getCopy();
  return (
    <>
      <TrackGuide slug={g.slug} />
      <SectionHeader section={{ ...SECTIONS.masterclasses, label: "Host a masterclass" }} title={copy[`${g.key}.title`]} intro={copy[`${g.key}.summary`]} />
      <section className="band on-offwhite pad">
        <div className="shell">
          <div className="reading">
            <Markdownish text={copy[`${g.key}.body`] ?? ""} />
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/masterclasses/host#apply" className="btn btn-main">
              Apply to host
            </Link>
            <Link href="/masterclasses/host" className="btn btn-second">
              All guides
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
