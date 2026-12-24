import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeader } from "@/components/ui/SectionHeader";

export const metadata: Metadata = {
  title: "For you",
  description: "Five quick questions, then posts and templates picked for your work.",
  alternates: { canonical: "/for-you" },
  // The questions and results come in step 3.
  robots: { index: false },
};

/** For you: placeholder until the five questions are built (step 3). */
export default function ForYouPage() {
  return (
    <>
      <SectionHeader
        section={{ key: "for-you", href: "/for-you", label: "For you", tone: "yellow", character: "buff", title: "Five questions. Then it's all yours.", intro: "" }}
        intro="Tell Buff what you work on and get the posts and templates that fit. The questions open soon."
      />
      <section className="band on-offwhite pad">
        <div className="shell flex flex-wrap gap-3">
          <Link href="/blog" className="btn btn-main">
            Read the blog
          </Link>
          <Link href="/templates" className="btn btn-second">
            Browse templates
          </Link>
        </div>
      </section>
    </>
  );
}
