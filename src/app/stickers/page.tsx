import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeader } from "@/components/ui/SectionHeader";

export const metadata: Metadata = {
  title: "Sticker packs",
  description: "Marketing stickers for proud days and meeting days.",
  alternates: { canonical: "/stickers" },
  // The shop comes in step 2.
  robots: { index: false },
};

/** Sticker packs: placeholder until the shop is built (step 2). */
export default function StickersPage() {
  return (
    <>
      <SectionHeader
        section={{ key: "stickers", href: "/stickers", label: "Sticker packs", tone: "indigo", character: "copycat", title: "Proud days. Meeting days.", intro: "" }}
        intro="Print packs for the wins, the deadlines and the calls that could have been an email. The shop opens soon."
      />
      <section className="band on-offwhite pad">
        <div className="shell">
          <Link href="/newsletter" className="btn btn-main">
            Tell me when it opens
          </Link>
        </div>
      </section>
    </>
  );
}
