"use client";
import { useState } from "react";
import { CharacterArt } from "@/components/brand/Character";
import { NewsletterForm } from "@/components/forms/NewsletterForm";

/*
 * Newsletter page pieces (round 2): a letter you have opened. A cream sheet with
 * airmail stripes, a stamp with Kabu, a postmark. After signing up the envelope
 * closes and Kabu flies off with it; then one optional question.
 */

const KABU = { eyes: "happy", mouth: "smile", extra: "" };

/** Stamp with Kabu and a perforated edge. */
export function Stamp({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`nl-stamp ${className}`}>
      <div className="nl-stamp-inner">
        <div className="w-[70%]">
          <CharacterArt id="kabu" face={KABU} still />
        </div>
        <span className="nl-stamp-value">₹0</span>
      </div>
    </div>
  );
}

/** Round postmark with the date. */
export function Postmark({ date, className = "" }: { date: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={`nl-postmark ${className}`}>
      <defs>
        <path id="pm-arc" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
      </defs>
      <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" strokeWidth="2" />
      <text fontSize="11" fontWeight="800" letterSpacing="2.2" fill="currentColor">
        <textPath href="#pm-arc">MARKETERS BUFFET · BY PIGEON ·</textPath>
      </text>
      <text x="60" y="64" textAnchor="middle" fontSize="12" fontWeight="800" fill="currentColor">
        {date}
      </text>
    </svg>
  );
}

const WORK = ["Brand", "Performance and ads", "Content and social", "Agency or freelance", "My own business", "Still studying"];

/** Envelope closing, Kabu flying off with it, then "What do you work on?" (optional). */
function SentAndAsk({ email, token }: { email: string; token?: string }) {
  const [answer, setAnswer] = useState("");
  const [other, setOther] = useState("");
  const [state, setState] = useState<"ask" | "sending" | "done" | "skip">(token ? "ask" : "skip");
  async function send(v: string) {
    if (!token || !v.trim()) return;
    setState("sending");
    await fetch("/api/newsletter/about", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, token, answer: v }) }).catch(() => {});
    setState("done");
  }
  return (
    <div role="status" className="grid gap-5">
      <div className="nl-send" aria-hidden>
        <div className="nl-envelope">
          <span className="nl-flap" />
        </div>
        <div className="nl-kabu">
          <CharacterArt id="kabu" face={KABU} still />
        </div>
      </div>
      <p className="h4">Check your inbox. Kabu is on the way.</p>
      {state === "ask" || state === "sending" ? (
        <div className="grid gap-3">
          <p className="font-bold">One optional question: what do you work on? It helps choose topics.</p>
          <div className="flex flex-wrap gap-2">
            {WORK.map((w) => (
              <button key={w} type="button" className="pill" aria-pressed={answer === w} onClick={() => (setAnswer(w), send(w))} disabled={state === "sending"}>
                {w}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(other);
            }}
          >
            <label className="sr-only" htmlFor="nl-other">
              Something else
            </label>
            <input id="nl-other" className="field min-w-0 flex-1" placeholder="Something else" maxLength={80} value={other} onChange={(e) => setOther(e.target.value)} />
            <button type="submit" className="btn btn-second shrink-0" disabled={!other.trim() || state === "sending"}>
              Send
            </button>
          </form>
          <button type="button" className="link justify-self-start text-[0.95rem]" onClick={() => setState("skip")}>
            Skip
          </button>
        </div>
      ) : state === "done" ? (
        <p className="font-semibold">Thanks. Noted.</p>
      ) : null}
    </div>
  );
}

/** The email box used on the letter (top and again at the end). */
export function LetterSignup({ location, button = "Count me in" }: { location: string; button?: string }) {
  return <NewsletterForm location={location} button={button} renderDone={(i) => <SentAndAsk {...i} />} />;
}
