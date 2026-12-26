import type { Metadata } from "next";
import Link from "next/link";
import { getCopy } from "@/lib/server/content";
import { EditablePage } from "@/components/page/EditablePage";
import { SECTIONS } from "@/content/site";
import { HEADER_LOOK } from "@/content/page-layout";
import { NewsletterForm } from "@/components/forms/NewsletterForm";

export const metadata: Metadata = {
  title: "Masterclasses",
  description: "Live masterclasses taught by working marketers, 60 to 90 minutes each.",
  alternates: { canonical: "/masterclasses" },
};

export const revalidate = 300;

/**
 * Masterclasses: Miss Deck header on yellow. Until the first session is
 * announced (step 5), the page shows the empty state and the waitlist.
 */
export default async function MasterclassesPage() {
  const copy = await getCopy();
  return (
    <EditablePage
      page="masterclasses"
      header={{ info: SECTIONS["masterclasses"], pattern: HEADER_LOOK["masterclasses"].pattern, }}
      slots={{
        body: (
          <>
      <section className="band on-offwhite pad" aria-labelledby="mc-empty">
        <div className="shell grid gap-10 md:grid-cols-[1.1fr_0.9fr] md:items-center">
          <div>
            <h2 id="mc-empty" className="h2">
              The first class is being planned.
            </h2>
            <p className="mt-4 max-w-[480px]">{copy["home.masterclass.text"]}</p>
          </div>
          <div className="card !bg-white p-6 sm:p-7">
            <p className="h4">Tell me when it opens</p>
            <div className="mt-4">
              <NewsletterForm location="masterclass_waitlist" source="masterclass_waitlist" button="Tell me first" success="You're on the list. Miss Deck will take attendance." />
            </div>
          </div>
        </div>
      </section>
      <section className="band on-pink pad" aria-labelledby="mc-host">
        <div className="shell flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 id="mc-host" className="h2">
              Want to teach one?
            </h2>
            <p className="mt-3 max-w-[460px]">Working marketers host the sessions and earn a share of every ticket.</p>
          </div>
          <Link href="/masterclasses/host" className="btn btn-main">
            Host a masterclass
          </Link>
        </div>
      </section>
          </>
        ),
      }}
    />
  );
}
