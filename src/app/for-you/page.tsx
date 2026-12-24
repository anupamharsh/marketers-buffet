import type { Metadata } from "next";
import Link from "next/link";
import { getCandidates } from "@/lib/server/for-you";
import { PlainHeader } from "@/components/layout/PlainHeader";
import { ForYouApp } from "@/components/for-you/ForYouApp";

export const metadata: Metadata = {
  title: "For you",
  description: "Five quick, optional questions, then the posts, tools and templates that fit your work, each with the reason it was picked.",
  alternates: { canonical: "/for-you" },
};

// The list of things to pick from (and how popular each one is) refreshes every hour.
export const revalidate = 3600;

/** For you (designs 11 to 16): lilac, its own small header, the questions or the picks. */
export default async function ForYouPage() {
  const candidates = await getCandidates();
  return (
    <div data-own-header>
      <section className="band on-lilac min-h-[80vh]" aria-label="For you">
        <PlainHeader>
          <Link href="/" className="link small">
            Back to the homepage
          </Link>
        </PlainHeader>
        <ForYouApp candidates={candidates} />
      </section>
    </div>
  );
}
