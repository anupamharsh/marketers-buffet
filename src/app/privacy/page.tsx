import type { Metadata } from "next";
import { getCopy, siteFrom } from "@/lib/server/content";
import { Legal } from "@/components/legal/Legal";
import { Markdownish } from "@/components/legal/Markdownish";

export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/privacy" } };
export const revalidate = 300;

export default async function Page() {
  const copy = await getCopy();
  return (
    <Legal title="Privacy policy" updated={copy["legal.privacy.updated"]}>
      <Markdownish text={copy["legal.privacy.body"]} email={siteFrom(copy).email} />
    </Legal>
  );
}
