import type { Metadata } from "next";
import { getCopy, siteFrom } from "@/lib/server/content";
import { Legal } from "@/components/legal/Legal";
import { Markdownish } from "@/components/legal/Markdownish";

export const metadata: Metadata = { title: "Refund policy", alternates: { canonical: "/refunds" } };
export const revalidate = 300;

export default async function Page() {
  const copy = await getCopy();
  return (
    <Legal title="Refund policy" updated={copy["legal.refunds.updated"]}>
      <Markdownish text={copy["legal.refunds.body"]} email={siteFrom(copy).email} />
    </Legal>
  );
}
