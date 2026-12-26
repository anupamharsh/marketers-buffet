/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { EditablePage } from "@/components/page/EditablePage";
import { getCopy, getSite, photosFrom } from "@/lib/server/content";
import { readerCount } from "@/lib/server/people";
import { Markdownish } from "@/components/legal/Markdownish";
import { Faq } from "@/components/ui/Faq";
import { Heading } from "@/components/ui/SectionHeader";
import { LetterSignup, Postmark, Stamp } from "@/components/newsletter/Letter";

export const metadata: Metadata = {
  title: "Newsletter",
  description: "What moved in marketing, every two weeks, in five minutes. One thing that worked, one that didn't, one to copy, one link worth the click.",
  alternates: { canonical: "/newsletter" },
};
export const revalidate = 300;

const PARTS = [
  { key: "nl.sample.worked", title: "One thing that worked", tone: "bg-mint" },
  { key: "nl.sample.didnt", title: "One thing that didn't", tone: "bg-pink" },
  { key: "nl.sample.copy", title: "One thing to copy", tone: "bg-paleyellow" },
  { key: "nl.sample.link", title: "One link worth the click", tone: "bg-lilac" },
] as const;

const FAQ = [
  { q: "How often does it come?", a: "Every two weeks. Never more. If there's nothing worth saying, it skips a week rather than fill space." },
  { q: "How do I leave?", a: "Every letter has an unsubscribe link at the bottom. One click and you're off, no questions." },
  { q: "What happens to my email?", a: "It's used only to send the letter, through Brevo. It's never sold or shared. Details are on the Privacy page." },
];

/**
 * Newsletter (round 2): looks like a letter you have opened. Cream sheet on lilac,
 * airmail stripes, Kabu's stamp and a postmark. The latest letter is open on the page;
 * until the first real one is out it is a sample, marked as such.
 * Past letters appear here once there are some.
 */
export default async function NewsletterPage() {
  const [c, site, readers] = await Promise.all([getCopy(), getSite(), readerCount()]);
  const photo = photosFrom(c)[0];
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" }).toUpperCase();
  return (
    <EditablePage
      page="newsletter"
      slots={{
        body: (
    <div className="on-lilac pattern pat-newsletter relative pb-20 pt-28 md:pt-32">
      <div className="shell grid gap-10">
        {/* 1. Top */}
        <section className="nl-sheet" aria-labelledby="nl-title">
          <Stamp className="absolute right-5 top-5 sm:right-8 sm:top-8" />
          <Postmark date={today} className="absolute right-24 top-16 hidden w-[110px] text-indigo/35 sm:block sm:right-32" />
          <div className="max-w-[560px]">
            <Heading as="h1" id="nl-title" name="Newsletter" tagline={c["home.newsletter.title1"]} />
            <p className="mt-4">{c["home.newsletter.text"]}</p>
            <p className="mt-3 font-extrabold">{c["nl.promise"]}</p>
            {readers > 500 ? <p className="mt-1 text-[0.95rem] font-semibold">{readers.toLocaleString("en-IN")} people read it.</p> : null}
            <div className="mt-7 max-w-[460px]">
              <LetterSignup location="newsletter_page" />
            </div>
          </div>
        </section>

        {/* 2. The latest letter, open on the page */}
        <article className="nl-sheet nl-letter" aria-labelledby="issue-title">
          <p className="label inline-flex rounded-full bg-indigo px-3 py-1 text-white">Sample issue</p>
          <p className="mt-4 text-[0.95rem] font-semibold">From {site.owner}, Marketers Buffet</p>
          <h2 id="issue-title" className="h2 mt-2">
            {c["nl.sample.title"]}
          </h2>
          <p className="mt-4 max-w-[640px]">{c["nl.sample.intro"]}</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-2">
            {PARTS.map((p, i) => (
              <li key={p.key} className={`rounded-[20px] ${p.tone} p-5 sm:p-6`}>
                <p className="label">
                  {i + 1}. {p.title}
                </p>
                <div className="mt-2 leading-relaxed [&_a]:font-bold [&_a]:underline">{p.key === "nl.sample.link" ? <Markdownish text={c[p.key]} email={site.email} /> : <p>{c[p.key]}</p>}</div>
              </li>
            ))}
          </ol>
          <p className="mt-8 font-semibold">That&apos;s it. See you in two weeks.</p>
          <p className="font-extrabold">{site.owner.split(" ")[0]}</p>
        </article>

        {/* 3. What is in each one */}
        <section aria-labelledby="each-title">
          <h2 id="each-title" className="h2">
            What&apos;s in each one
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PARTS.map((p) => (
              <li key={p.key} className="card !bg-white p-5 font-extrabold">
                {p.title}
              </li>
            ))}
          </ul>
        </section>

        {/* 5. Who writes it */}
        <section className="nl-sheet grid items-center gap-6 sm:grid-cols-[auto_1fr]" aria-labelledby="who-title">
          <div className="relative h-28 w-28 overflow-hidden rounded-full bg-lilac">{photo ? <img src={photo.src} alt={photo.alt || site.owner} className="h-full w-full object-cover" /> : null}</div>
          <div>
            <h2 id="who-title" className="h3">
              Who writes it
            </h2>
            <p className="mt-2 max-w-[560px]">{c["nl.writer"]}</p>
          </div>
        </section>

        {/* 6. Questions */}
        <section aria-labelledby="nlq-title">
          <h2 id="nlq-title" className="h2">
            Questions
          </h2>
          <Faq items={FAQ} className="mt-6" />
        </section>

        {/* 7. Email box again */}
        <section className="nl-sheet" aria-labelledby="again-title">
          <h2 id="again-title" className="h3">
            {c["nl.again"]}
          </h2>
          <div className="mt-5 max-w-[460px]">
            <LetterSignup location="newsletter_page_end" />
          </div>
        </section>
      </div>
    </div>
        ),
      }}
    />
  );
}
