import type { Metadata } from "next";
import { EmailLink } from "@/components/account/EmailLink";
export const metadata: Metadata = { title: "Account", robots: { index: false } };
/** Landing page for the links in sign-up and password emails. */
export default function EmailLinkPage() {
  return (
    <section className="band on-offwhite">
      <div className="shell grid place-items-center pb-20 pt-28 md:pt-32">
        <div className="card w-full max-w-[460px] !bg-white p-6 sm:p-8">
          <EmailLink />
        </div>
      </div>
    </section>
  );
}
