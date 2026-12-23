import type { Metadata } from "next";
import { getCopy, siteFrom } from "@/lib/server/content";
import { Legal } from "@/components/legal/Legal";
import { Markdownish } from "@/components/legal/Markdownish";
import { CookieSettingsButton } from "@/components/legal/CookieSettingsButton";

export const metadata: Metadata = { title: "Cookie policy", alternates: { canonical: "/cookies" } };
export const revalidate = 300;

export default async function Page() {
  const copy = await getCopy();
  return (
    <Legal title="Cookie policy" updated={copy["legal.cookies.updated"]} action={<CookieSettingsButton />}>
      <Markdownish text={copy["legal.cookies.body"]} email={siteFrom(copy).email} />
    </Legal>
  );
}
