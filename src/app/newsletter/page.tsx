import type { Metadata } from "next";
import { Heading } from "@/components/ui/Heading";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { getCopy } from "@/lib/server/content";

export const metadata: Metadata = {
  title: "Newsletter",
  description: "What moved in Indian marketing this fortnight: campaigns, launches, platform updates and AI, every two weeks.",
  alternates: { canonical: "/newsletter" },
};

const FACTS = ["Every two weeks", "5-minute read", "Free"];

/* Handoff: no past issues page. */
export const revalidate = 300;

export default async function NewsletterPage() {
  const copy = await getCopy();
  return (
    <div className="pb-24 pt-24 md:pt-28">
      <section className="panel on-dark bg-indigo" aria-labelledby="nl-title">
        <div className="shell section relative z-[1] grid gap-12 lg:grid-cols-2 lg:items-center">
          <Heading as="h1" label="Newsletter" id="nl-title" lead={copy["home.newsletter.title1"]} tail={copy["home.newsletter.title2"]} />
          <div className="grid gap-6">
            <p className="max-w-md text-[1.0625rem] leading-relaxed text-offwhite">
              {copy["home.newsletter.text"]}
            </p>
            <ul className="flex flex-wrap gap-2">
              {FACTS.map((f) => (
                <li key={f} className="pill pill-lilac">
                  {f}
                </li>
              ))}
            </ul>
            <div className="max-w-md">
              <NewsletterForm location="newsletter_page" />
              <p className="mt-3 text-[0.8125rem] text-muted">Unsubscribe in one click, no hard feelings.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
