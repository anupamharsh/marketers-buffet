import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/SectionHeader";

/** One shared text layout for Privacy, Terms, Refunds and Cookies: title, last updated, text in the reading column. */
export function Legal({ title, updated, children, action }: { title: string; updated: string; children: ReactNode; action?: ReactNode }) {
  return (
    <>
      <PageHeader label="Legal" title={title} intro={`Last updated ${updated}`}>
        {action}
      </PageHeader>
      {/* OWNER REVIEW: draft text. Replace with the final legal text before launch. */}
      <div className="on-offwhite">
        <div className="shell pb-20 pt-12 md:pt-14">
          <div className="reading">{children}</div>
        </div>
      </div>
    </>
  );
}
