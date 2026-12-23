import type { Metadata } from "next";
import { getCopy, siteFrom } from "@/lib/server/content";
import { Legal } from "@/components/legal/Legal";
import { Markdownish } from "@/components/legal/Markdownish";

export const metadata: Metadata = { title: "Terms of use", alternates: { canonical: "/terms" } };
export const revalidate = 300;

export default async function Page() {
  const copy = await getCopy();
  return (
    <Legal title="Terms of use" updated={copy["legal.terms.updated"]}>
      <Markdownish text={copy["legal.terms.body"]} email={siteFrom(copy).email} />
    </Legal>
  );
}
