import type { Metadata } from "next";
import { SignIn } from "@/components/account/SignIn";
import { Character } from "@/components/brand/Character";

export const metadata: Metadata = { title: "Sign in", robots: { index: false }, alternates: { canonical: "/signin" } };

/** Sign in: off-white, Buff beside the text, the sign-in card on the right. */
export default function SignInPage() {
  return (
    <section className="band on-offwhite">
      <div className="shell grid items-center gap-12 pb-20 pt-28 md:pt-32 lg:grid-cols-2">
        <div>
          <p className="label">Account</p>
          <h1 className="h1 mt-2">Sign in.</h1>
          <p className="mt-5 max-w-[440px]">Save posts for later, download anything you bought again, and see your calls in one place. No passwords: use Google or a one-time code sent to your email.</p>
          <div className="mt-8 w-[130px] md:w-[150px]">
            <Character id="buff" />
          </div>
        </div>
        <div className="card w-full max-w-[460px] !bg-white p-6 sm:p-8 lg:justify-self-end">
          <SignIn />
        </div>
      </div>
    </section>
  );
}
