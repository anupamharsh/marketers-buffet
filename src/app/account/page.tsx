import type { Metadata } from "next";
import { Account } from "@/components/account/Account";
import { PageHeader } from "@/components/ui/SectionHeader";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return (
    <>
      <PageHeader label="Account" title="Your account." />
      <div className="on-offwhite">
        <div className="shell pb-20 pt-10">
          <Account />
        </div>
      </div>
    </>
  );
}
