import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SECTIONS } from "@/content/site";

export const metadata: Metadata = {
  title: "Host a masterclass",
  description: "Teach a live 60 to 90 minute masterclass for working marketers and earn a share of every ticket.",
  alternates: { canonical: "/masterclasses/host" },
  // The full page (application form, FAQ) comes in step 5.
  robots: { index: false },
};

/** Host a masterclass: placeholder until the application form is built (step 5). */
export default function HostPage() {
  return (
    <>
      <SectionHeader
        section={{ ...SECTIONS.masterclasses, label: "Host a masterclass", title: "Teach the room. Keep a share." }}
        intro="Pick one problem your audience faces this month, teach it live for 60 to 90 minutes, and earn a share of every ticket."
      />
      <section className="band on-offwhite pad">
        <div className="shell flex flex-wrap items-center justify-between gap-6">
          <p className="max-w-[520px]">The application form opens soon. Until then, email a topic and three things people will learn.</p>
          <Link href="mailto:marketersbuffet@gmail.com?subject=Host%20a%20masterclass" className="btn btn-main">
            Email your idea
          </Link>
        </div>
      </section>
    </>
  );
}
