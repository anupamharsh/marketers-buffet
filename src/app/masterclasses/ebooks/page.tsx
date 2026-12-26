import type { Metadata } from "next";
import Link from "next/link";
import { getCopy } from "@/lib/server/content";
import { getEbooks, toPublicEbook } from "@/lib/server/events";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { EbookCard } from "@/components/events/EbookCard";
import { SECTIONS } from "@/content/site";

export const metadata: Metadata = {
  title: "E-books",
  description: "Short, practical e-books for working marketers.",
  alternates: { canonical: "/masterclasses/ebooks" },
};

/** E-books (functional spec): listing with topic filters. Lives under Masterclasses for now. */
export default async function EbooksPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const [{ topic }, copy, all] = await Promise.all([searchParams, getCopy(), getEbooks()]);
  const topics = [...new Set(all.map((e) => e.topic))].sort();
  const list = topic ? all.filter((e) => e.topic === topic) : all;
  return (
    <>
      <SectionHeader section={{ ...SECTIONS.masterclasses, label: "E-books", title: "Long reads. Short on fluff." }} intro={copy["ebooks.intro"]} />
      <section className="band on-offwhite pad" aria-label="E-books">
        <div className="shell">
          {all.length ? (
            <>
              {topics.length > 1 ? (
                <nav aria-label="Topics" className="flex flex-wrap gap-2">
                  <Link href="/masterclasses/ebooks" aria-current={!topic ? "page" : undefined} className={`pill ${!topic ? "!bg-indigo !text-white" : "!bg-white"}`}>
                    All
                  </Link>
                  {topics.map((t) => (
                    <Link key={t} href={`/masterclasses/ebooks?topic=${encodeURIComponent(t)}`} aria-current={topic === t ? "page" : undefined} className={`pill ${topic === t ? "!bg-indigo !text-white" : "!bg-white"}`}>
                      {t}
                    </Link>
                  ))}
                </nav>
              ) : null}
              <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {list.map((e) => (
                  <li key={e.slug}>
                    <EbookCard e={toPublicEbook(e)} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
              <p className="max-w-[520px]">The first e-book is being written. It will be announced in the newsletter. Join it to hear first.</p>
              <div className="w-full max-w-[440px]">
                <NewsletterForm location="ebooks_page" success="You're in. The first e-book will land in your inbox." />
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
