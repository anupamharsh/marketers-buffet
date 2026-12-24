import type { Metadata } from "next";
import { getCopy } from "@/lib/server/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { NewsletterForm } from "@/components/forms/NewsletterForm";

export const metadata: Metadata = {
  title: "Newsletter",
  description: "What moved in marketing, every two weeks, in five minutes. Campaigns, launches, platform updates and AI.",
  alternates: { canonical: "/newsletter" },
};

const FACTS = [
  { title: "Every two weeks", text: "One short letter, twice a month." },
  { title: "Five minutes", text: "What moved in marketing, short enough for one chai." },
  { title: "Free", text: "No spam in the satchel. Unsubscribe in one click." },
];

export const revalidate = 300;

/** Newsletter: Kabu header on lilac with the sign-up form, then three plain facts. */
export default async function NewsletterPage() {
  const copy = await getCopy();
  return (
    <>
      <SectionHeader section="newsletter" title={copy["home.newsletter.title1"]} intro={copy["home.newsletter.text"]}>
        <div id="signup" className="max-w-[440px]">
          <NewsletterForm location="newsletter_page" />
        </div>
      </SectionHeader>
      <section className="band on-offwhite pad" aria-label="What you get">
        <ul className="shell grid gap-5 md:grid-cols-3">
          {FACTS.map((f, i) => (
            <li key={f.title} className={`card p-6 ${["!bg-white", "!bg-mint", "!bg-paleyellow"][i]}`}>
              <h2 className="h4">{f.title}</h2>
              <p className="mt-2">{f.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
