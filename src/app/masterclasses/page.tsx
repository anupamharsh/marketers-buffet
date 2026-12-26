import type { Metadata } from "next";
import Link from "next/link";
import { getCopy } from "@/lib/server/content";
import { getEbooks, getMasterclasses, seatsLeft, seatsTaken, toPublicEbook, toPublicMc } from "@/lib/server/events";
import { EditablePage } from "@/components/page/EditablePage";
import { SECTIONS } from "@/content/site";
import { HEADER_LOOK } from "@/content/page-layout";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { McCard } from "@/components/events/McCard";
import { EbookCard } from "@/components/events/EbookCard";
import { Faq } from "@/components/ui/Faq";
import { endOf, faqFrom, SAMPLE_MASTERCLASS } from "@/content/events";

export const metadata: Metadata = {
  title: "Masterclasses",
  description: "Live masterclasses taught by working marketers, 60 to 90 minutes each.",
  alternates: { canonical: "/masterclasses" },
};
export const revalidate = 300;

const STEPS = [
  { t: "Pick a session", d: "One topic, one working marketer, 60 to 90 minutes." },
  { t: "Pay and get your seat", d: "Your ticket and a calendar file land in your inbox." },
  { t: "Join live, keep the recording", d: "Ask your questions live. The recording and slides stay in your account." },
];

/**
 * Masterclasses (round 1 functional spec): upcoming sessions, a sample card until the
 * first one, how it works, past sessions with recordings, the e-book shelf, hosting, questions.
 */
export default async function MasterclassesPage() {
  const [copy, all, books] = await Promise.all([getCopy(), getMasterclasses(), getEbooks()]);
  const taken = all.length ? await seatsTaken(all.map((m) => m.slug)) : {};
  const now = Date.now();
  const live = all.filter((m) => !m.cancelled);
  const upcoming = live.filter((m) => endOf(m) > now);
  const past = live.filter((m) => endOf(m) <= now && m.recording && m.recordingPrice).reverse();
  const showSample = copy["mc.sample"]?.trim().toLowerCase() !== "no";
  const faq = faqFrom(copy["mc.faq"] ?? "");
  return (
    <EditablePage
      page="masterclasses"
      header={{ info: { ...SECTIONS.masterclasses, intro: copy["mc.hero"] || SECTIONS.masterclasses.intro }, pattern: HEADER_LOOK["masterclasses"].pattern }}
      slots={{
        body: (
          <>
            <section className="band on-offwhite pad" aria-labelledby="mc-up">
              <div className="shell">
                <h2 id="mc-up" className="h2">
                  {upcoming.length ? "Coming up" : "The first class is being planned."}
                </h2>
                {upcoming.length ? (
                  <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {upcoming.map((m) => (
                      <li key={m.slug}>
                        <McCard m={toPublicMc(m)} left={seatsLeft(m, taken[m.slug] ?? 0)} />
                      </li>
                    ))}
                    {showSample ? (
                      <li>
                        <McCard m={SAMPLE_MASTERCLASS} left={null} sample />
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <div className="mt-8 grid gap-8 md:grid-cols-[1.1fr_0.9fr] md:items-start">
                    <div className="card !bg-white p-6 sm:p-7">
                      <p className="max-w-[480px]">No masterclass scheduled right now. {copy["home.masterclass.text"]}</p>
                      <p className="h4 mt-5">Tell me when it opens</p>
                      <div className="mt-4">
                        <NewsletterForm location="masterclass_waitlist" source="masterclass_waitlist" button="Notify me" success="You're on the list. Miss Deck will take attendance." />
                      </div>
                    </div>
                    {showSample ? <McCard m={SAMPLE_MASTERCLASS} left={null} sample /> : null}
                  </div>
                )}
              </div>
            </section>
            <section className="band on-yellow pad" aria-labelledby="mc-how">
              <div className="shell">
                <h2 id="mc-how" className="h2">
                  How it works
                </h2>
                <ol className="mt-8 grid gap-5 md:grid-cols-3">
                  {STEPS.map((s, i) => (
                    <li key={s.t} className="card !bg-white p-6">
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-indigo font-extrabold text-white">{i + 1}</span>
                      <p className="h4 mt-4">{s.t}</p>
                      <p className="mt-2">{s.d}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
            {past.length ? (
              <section className="band on-offwhite pad" aria-labelledby="mc-past">
                <div className="shell">
                  <h2 id="mc-past" className="h2">
                    Past sessions
                  </h2>
                  <p className="mt-3 max-w-[520px]">Missed one? The recordings are for sale.</p>
                  <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {past.map((m) => (
                      <li key={m.slug}>
                        <McCard m={toPublicMc(m)} left={null} />
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            ) : null}
            {books.length ? (
              <section className="band on-offwhite pad" aria-labelledby="mc-books">
                <div className="shell">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <h2 id="mc-books" className="h2">
                      E-books
                    </h2>
                    <Link href="/masterclasses/ebooks" className="btn btn-second">
                      View all
                    </Link>
                  </div>
                  <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {books.slice(0, 4).map((e) => (
                      <li key={e.slug}>
                        <EbookCard e={toPublicEbook(e)} />
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            ) : null}
            <section className="band on-pink pad" aria-labelledby="mc-host">
              <div className="shell flex flex-wrap items-center justify-between gap-6">
                <div>
                  <h2 id="mc-host" className="h2">
                    Want to teach one?
                  </h2>
                  <p className="mt-3 max-w-[460px]">Working marketers host the sessions and earn a share of every ticket. Read how hosting works, then apply.</p>
                </div>
                <Link href="/masterclasses/host" className="btn btn-main">
                  Host a masterclass
                </Link>
              </div>
            </section>
            {faq.length ? (
              <section className="band on-offwhite pad" aria-labelledby="mc-faq">
                <div className="shell">
                  <h2 id="mc-faq" className="h2">
                    Questions people ask
                  </h2>
                  <Faq items={faq} className="mt-8" />
                </div>
              </section>
            ) : null}
          </>
        ),
      }}
    />
  );
}
