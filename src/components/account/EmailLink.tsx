"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase-browser";
import { JUST_SIGNED_IN } from "@/components/layout/AccountButton";
import { toast } from "@/components/ui/Toaster";
import { MIN_PASSWORD } from "./SignIn";

const safeNext = (v: string | null) => (v && v.startsWith("/") && !v.startsWith("//") ? v : "/account");

/**
 * Where the links in auth emails land.
 *   ?type=recovery  "Forgot password": set a new password.
 *   ?type=signup    confirm the email of a new account.
 * Links carry token_hash (works on any device, see the Supabase email templates) or,
 * with Supabase's default templates, a code that only works in the same browser.
 */
export function EmailLink() {
  const id = useId();
  const router = useRouter();
  const [type, setType] = useState<"recovery" | "signup">("signup");
  const [state, setState] = useState<"checking" | "ready" | "bad" | "done">("checking");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const t = p.get("type") === "recovery" ? "recovery" : "signup";
    setType(t);
    const next = safeNext(p.get("next"));
    const sb = supabase();
    if (!sb) return setState("bad");
    let done = false;
    const ok = () => {
      if (done) return;
      done = true;
      if (t === "recovery") setState("ready");
      else {
        try {
          sessionStorage.setItem(JUST_SIGNED_IN, "1");
        } catch {}
        setState("done");
        router.replace(next);
      }
    };
    const hash = p.get("token_hash");
    if (hash) {
      sb.auth.verifyOtp({ token_hash: hash, type: t === "recovery" ? "recovery" : "email" }).then(({ error }) => (error ? setState("bad") : ok()));
      return;
    }
    // Default templates: the client swaps ?code= for a session by itself.
    const { data } = sb.auth.onAuthStateChange((_e, s) => s && ok());
    sb.auth.getSession().then(({ data: d }) => d.session && ok());
    const timer = setTimeout(() => !done && setState("bad"), 6000);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, [router]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) return setErr(`Use at least ${MIN_PASSWORD} characters.`);
    setBusy(true);
    setErr(null);
    const { error } = await supabase()!.auth.updateUser({ password });
    setBusy(false);
    if (error) return setErr(/same|different/i.test(error.message) ? "Pick a password you haven't used here before." : "That didn't work. Ask for a new link and try again.");
    toast("Password saved. You're signed in.", 4000);
    setState("done");
    router.replace("/account");
  }

  if (state === "checking" || state === "done") return <p role="status">{type === "recovery" ? "Checking your link…" : "Confirming your email…"}</p>;
  if (state === "bad") {
    return (
      <div className="grid gap-4">
        <p className="h4">This link has expired or was already used.</p>
        <p>Links work once, for one hour.{type === "recovery" ? " Ask for a new one and open it on this device." : " Sign in, or make the account again to get a new link."}</p>
        <Link href="/signin" className="btn btn-main justify-self-start">
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form onSubmit={save} noValidate className="grid gap-3">
      <p className="h4">Set a new password</p>
      <label htmlFor={`${id}-p`} className="text-sm font-medium">
        New password <span className="font-normal">(at least {MIN_PASSWORD} characters)</span>
      </label>
      <div className="relative">
        <input id={`${id}-p`} type={show ? "text" : "password"} autoComplete="new-password" className="field pr-20" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        <button type="button" className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold" aria-pressed={show} onClick={() => setShow((v) => !v)}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
      <button type="submit" className="btn btn-main mt-1 w-full" disabled={busy}>
        {busy ? "Saving…" : "Save password"}
      </button>
      {err ? (
        <p role="alert" className="text-sm font-medium text-[#b3320b]">
          {err}
        </p>
      ) : null}
    </form>
  );
}
