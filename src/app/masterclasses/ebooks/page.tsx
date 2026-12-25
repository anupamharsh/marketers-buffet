import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { SECTIONS } from "@/content/site";

export const metadata: Metadata = {
  title: "E-books",
  description: "Short, practical e-books for working marketers.",
  alternates: { canonical: "/masterclasses/ebooks" },
  // The shop for e-books comes in a later step.
  robots: { index: false },
};

/** E-books: placeholder until the e-book shop is built. Linked from the footer. */
export default function EbooksPage() {
  return (
    <>
      <SectionHeader section={{ ...SECTIONS.masterclasses, label: "E-books", title: "Long reads. Short on fluff." }} intro="Short, practical e-books for working marketers. The first ones are being written." />
      <section className="band on-offwhite pad">
        <div className="shell grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <p className="max-w-[520px]">The first e-book will be announced in the newsletter. Join it to hear first.</p>
          <div className="w-full max-w-[440px]">
            <NewsletterForm location="ebooks_page" success="You're in. The first e-book will land in your inbox." />
          </div>
        </div>
      </section>
    </>
  );
}
