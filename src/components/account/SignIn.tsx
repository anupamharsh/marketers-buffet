"use client";
import { useRouter } from "next/navigation";
import { JUST_SIGNED_IN } from "@/components/layout/AccountButton";
import { useEffect, useId, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { authConfigured, supabase } from "@/lib/supabase-browser";
import { SIGNUP_PREF, WORDING } from "@/lib/sources";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD = 8;

/** Only allow same-site paths as the return address. */
function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/account";
}

type Mode = "signin" | "signup" | "forgot";

/** Friendly words for Supabase's auth errors. */
function why(message: string) {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Check them, or reset your password.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first: open the link we sent when you made the account.";
  if (/already registered|already exists/i.test(message)) return "There's already an account with this email. Sign in instead, or reset your password.";
  if (/rate|limit|seconds/i.test(message)) return "Too many tries. Wait a minute and try again.";
  if (/password/i.test(message) && /(weak|short|least|characters)/i.test(message)) return `Use a longer password: at least ${MIN_PASSWORD} characters.`;
  return "That didn't work. Try again in a moment.";
}

/** Sign in with email and password (or Google), make an account, or reset a forgotten password. */
export function SignIn() {
  const id = useId();
  const router = useRouter();
  const { session, ready } = useAuth();
  const [next, setNext] = useState("/account");
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setNext(safeNext(p.get("next")));
    if (p.get("mode") === "signup") setMode("signup");
    const e = p.get("error_description");
    if (e) setErr(e.slice(0, 200));
  }, []);

  // Back to the page they came from. The header passes it as ?next=.
  useEffect(() => {
    if (ready && session) router.replace(next);
  }, [ready, session, next, router]);

  if (!authConfigured()) {
    return <p className="rounded-[20px] border border-indigo/14 bg-white p-5">Sign-in isn&apos;t switched on yet. Check back soon.</p>;
  }

  const switchTo = (m: Mode) => {
    setMode(m);
    setErr(null);
    setInfo(null);
    setUnconfirmed(false);
  };
  /** Kept until the account exists (AuthProvider sends it to /api/me/hello). */
  const keepPref = () => {
    try {
      sessionStorage.setItem(SIGNUP_PREF, JSON.stringify({ newsletter: consent, page: next }));
      sessionStorage.setItem(JUST_SIGNED_IN, "1");
    } catch {}
  };

  async function google() {
    setErr(null);
    setBusy(true);
    keepPref();
    const { error } = await supabase()!.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/signin?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setErr("Google sign-in didn't start. Try again, or use your email and password.");
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setInfo(null);
    const mail = email.trim();
    if (!EMAIL_RE.test(mail)) return setErr("That email doesn't look right. Check for typos?");
    const sb = supabase()!;
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await sb.auth.resetPasswordForEmail(mail, { redirectTo: `${window.location.origin}/signin/link?type=recovery` });
        if (error && /rate|limit|seconds/i.test(error.message)) throw error;
        // Same message whether or not the account exists, so nobody can test which emails have accounts.
        setInfo(`If ${mail} has an account, a link to set a new password is on its way. It works for one hour. Check spam too.`);
        return;
      }
      if (password.length < MIN_PASSWORD) return setErr(`Use at least ${MIN_PASSWORD} characters for the password.`);
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email: mail, password });
        if (error) {
          setUnconfirmed(/email not confirmed/i.test(error.message));
          throw error;
        }
        keepPref();
        return;
      }
      keepPref();
      const { data, error } = await sb.auth.signUp({
        email: mail,
        password,
        options: { emailRedirectTo: `${window.location.origin}/signin/link?type=signup&next=${encodeURIComponent(next)}` },
      });
      if (error) throw error;
      if (!data.session) {
        // Supabase returns no identities when the email is already taken (without saying so).
        if (data.user && data.user.identities?.length === 0) setErr("There's already an account with this email. Sign in instead, or reset your password.");
        else setInfo(`Almost there. We sent a link to ${mail}. Open it to confirm your email, then you're signed in.`);
      }
    } catch (x) {
      setErr(why((x as Error).message || ""));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    const { error } = await supabase()!.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/signin/link?type=signup&next=${encodeURIComponent(next)}` } });
    setBusy(false);
    setUnconfirmed(false);
    if (error) setErr(why(error.message));
    else setInfo("A new confirmation link is on its way.");
  }

  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Make an account" : "Reset your password";

  return (
    <div className="grid gap-6">
      <h2 className="h3">{title}</h2>
      {mode !== "forgot" ? (
        <>
          <button type="button" onClick={google} disabled={busy} className="btn btn-second min-h-12 w-full gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/tools/google.svg" alt="" width={18} height={18} />
            Continue with Google
          </button>
          <div className="flex items-center gap-3 text-sm" aria-hidden>
            <span className="h-px flex-1 bg-indigo/20" /> or <span className="h-px flex-1 bg-indigo/20" />
          </div>
        </>
      ) : (
        <p className="-mt-3 text-sm">Enter your account email. We&apos;ll send a link to set a new password.</p>
      )}

      <form onSubmit={submit} noValidate className="grid gap-3">
        <label htmlFor={`${id}-e`} className="text-sm font-medium">
          Email
        </label>
        <input
          id={`${id}-e`}
          type="email"
          inputMode="email"
          autoComplete="email"
          className="field"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErr(null);
          }}
        />
        {mode !== "forgot" ? (
          <>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <label htmlFor={`${id}-p`} className="text-sm font-medium">
                Password
              </label>
              {mode === "signin" ? (
                <button type="button" className="link text-sm" onClick={() => switchTo("forgot")}>
                  Forgot password?
                </button>
              ) : (
                <span className="text-xs">At least {MIN_PASSWORD} characters</span>
              )}
            </div>
            <div className="relative">
              <input
                id={`${id}-p`}
                type={show ? "text" : "password"}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                className="field pr-20"
                value={password}
                minLength={MIN_PASSWORD}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErr(null);
                }}
              />
              <button type="button" className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold" aria-pressed={show} onClick={() => setShow((v) => !v)}>
                {show ? "Hide" : "Show"}
              </button>
            </div>
          </>
        ) : null}
        {mode === "signup" ? (
          <label className="mt-1 flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] h-5 w-5 shrink-0 accent-[#1a0b4b]" />
            <span>{WORDING.newsletterTick}</span>
          </label>
        ) : null}
        <button type="submit" className="btn btn-main mt-1 w-full" disabled={busy}>
          {busy ? "One moment…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Make my account" : "Email me a reset link"}
        </button>
      </form>

      {info ? (
        <p role="status" className="rounded-[16px] bg-mint p-4 text-sm font-semibold">
          {info}
        </p>
      ) : null}
      {err ? (
        <p role="alert" className="text-sm font-medium text-[#b3320b]">
          {err}{" "}
          {unconfirmed ? (
            <button type="button" className="link" onClick={resend} disabled={busy}>
              Send the link again
            </button>
          ) : null}
        </p>
      ) : null}

      <p className="text-sm">
        {mode === "signin" ? (
          <>
            New here?{" "}
            <button type="button" className="link" onClick={() => switchTo("signup")}>
              Make an account
            </button>
            <br />
            Used a one-time code before? Click &quot;Forgot password?&quot; to set a password.
          </>
        ) : (
          <>
            {mode === "signup" ? "Already have an account? " : "Remembered it? "}
            <button type="button" className="link" onClick={() => switchTo("signin")}>
              Sign in
            </button>
          </>
        )}
      </p>
    </div>
  );
}
