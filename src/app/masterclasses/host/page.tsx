import type { Metadata } from "next";
import Link from "next/link";
import { getCopy } from "@/lib/server/content";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Faq } from "@/components/ui/Faq";
import { HostForm } from "@/components/events/HostForm";
import { SECTIONS } from "@/content/site";
import { faqFrom } from "@/content/events";
import { HOST_GUIDES } from "@/content/host";

export const metadata: Metadata = {
  title: "Host a masterclass",
  description: "Teach a live 60 to 90 minute masterclass for working marketers and earn a share of every ticket.",
  alternates: { canonical: "/masterclasses/host" },
};
export const revalidate = 300;

const WHY = [
  { t: "Earn on every ticket", d: "A revenue share on every ticket and recording sale, agreed in writing first." },
  { t: "A recording to reuse", d: "A polished recording of your session for your own portfolio." },
  { t: "An audience of marketers", d: "We promote the session to people who do the work." },
  { t: "No tech on your side", d: "Event page, tickets, reminders and the live room are on us." },
];
const STEPS = ["Apply with a topic and three outcomes", "Plan the session together on a short call", "We promote and sell the tickets", "You teach live and get paid"];

/** Host a masterclass (functional spec): why, how, the three guides, questions, and the form. */
export default async function HostPage() {
  const copy = await getCopy();
  const faq = faqFrom(copy["host.faq"] ?? "");
  return (
    <>
      <SectionHeader section={{ ...SECTIONS.masterclasses, label: "Host a masterclass", title: "Teach what you do every day." }} intro={copy["host.hero"]}>
        <a href="#apply" className="btn btn-main">
          Apply to host
        </a>
      </SectionHeader>
      <section className="band on-offwhite pad" aria-labelledby="h-why">
        <div className="shell">
          <h2 id="h-why" className="h2">
            Why host
          </h2>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map((w) => (
              <li key={w.t} className="card !bg-white p-6">
                <p className="h4">{w.t}</p>
                <p className="mt-2">{w.d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="band on-yellow pad" aria-labelledby="h-how">
        <div className="shell">
          <h2 id="h-how" className="h2">
            How it works
          </h2>
          <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s} className="card !bg-white p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-indigo font-extrabold text-white">{i + 1}</span>
                <p className="h4 mt-4">{s}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="band on-offwhite pad" aria-labelledby="h-guides">
        <div className="shell">
          <h2 id="h-guides" className="h2">
            How hosting works
          </h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            {HOST_GUIDES.map((g) => (
              <li key={g.slug} className="card relative p-6">
                <p className="h4">
                  <Link href={`/masterclasses/host/${g.slug}`} className="after:absolute after:inset-0 after:content-['']">
                    {copy[`${g.key}.title`]}
                  </Link>
                </p>
                <p className="mt-2">{copy[`${g.key}.summary`]}</p>
                <span className="link mt-4 inline-block font-bold">Read the guide</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      {faq.length ? (
        <section className="band on-offwhite pad pt-0" aria-labelledby="h-faq">
          <div className="shell">
            <h2 id="h-faq" className="h2">
              Questions hosts ask
            </h2>
            <Faq items={faq} className="mt-8" />
          </div>
        </section>
      ) : null}
      <section id="apply" className="band on-pink pad scroll-mt-24" aria-labelledby="h-apply">
        <div className="shell grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 id="h-apply" className="h2">
              Apply to host
            </h2>
            <p className="mt-4 max-w-[420px]">Tell us what you would teach. Harsh reads every application and replies within a week.</p>
          </div>
          <div className="card !bg-white p-6 sm:p-8">
            <HostForm />
          </div>
        </div>
      </section>
    </>
  );
}
