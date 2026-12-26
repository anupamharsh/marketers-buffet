"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Kind } from "@/content/types";
import { useAuth } from "@/components/providers/AuthProvider";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { Icon } from "@/components/ui/Icon";
import { Character, type CharacterId } from "@/components/brand/Character";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { Comments } from "./Comments";
import { Helpful } from "./Helpful";

/*
 * End of every Blog, Automations, AI in Marketing and Templates page (round 2):
 * request box, comments, newsletter strip, then the footer.
 */

const ASK: Record<Kind, { heading: string; line: string; box: string; character: CharacterId; tone: string }> = {
  blog: { heading: "What do you want to read next?", line: "Nib takes requests. Nib does not take deadlines.", box: "A topic, a rant, a question", character: "nib", tone: "on-lilac" },
  automations: { heading: "What are you still doing by hand?", line: "Tell Cog. Cog hates effort more than you do.", box: "The task you repeat every week", character: "cog", tone: "on-mint" },
  "ai-edge": { heading: "What should Zed try next?", line: "If it goes wrong, you get to read about it.", box: "A tool, a prompt, a bad idea", character: "zed", tone: "on-blue" },
  templates: { heading: "What are you tired of making from scratch?", line: "Copycat will see what can be done.", box: "A brief, a tracker, a deck", character: "copycat", tone: "on-pink" },
};

type Req = { id: string; body: string; status: "open" | "planned" | "done"; link: string | null; votes: number; voted: boolean };

/** Fills the request box from outside (search with no results). */
export const ASK_EVENT = "mb:ask";

export function RequestBox({ kind, prefill = "" }: { kind: Kind; prefill?: string }) {
  const id = useId();
  const a = ASK[kind];
  const { api } = useAuth();
  const ts = useRef<TurnstileHandle>(null);
  const [list, setList] = useState<Req[]>([]);
  const [text, setText] = useState(prefill);
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/requests?kind=${kind}`)
      .then((r) => (r.ok ? r.json() : { requests: [] }))
      .then((d: { requests: Req[] }) => setList(d.requests))
      .catch(() => {});
  }, [kind]);
  useEffect(() => {
    const ask = new URLSearchParams(window.location.search).get("ask");
    if (ask) setText(ask.slice(0, 300));
    const on = (e: Event) => {
      setText(String((e as CustomEvent).detail ?? "").slice(0, 300));
      setState("idle");
    };
    window.addEventListener(ASK_EVENT, on);
    return () => window.removeEventListener(ASK_EVENT, on);
  }, []);
  useEffect(() => setText((t) => t || prefill), [prefill]);

  async function vote(r: Req) {
    if (r.voted) return;
    setList((l) => l.map((x) => (x.id === r.id ? { ...x, voted: true, votes: x.votes + 1 } : x)));
    await fetch("/api/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "vote", id: r.id }) }).catch(() => {});
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (text.trim().length < 3) return setErr("Write a few words so we know what you mean.");
    setState("sending");
    setErr(null);
    try {
      const r = await api("/api/requests", { method: "POST", body: JSON.stringify({ kind, body: text, name, website, token: await ts.current?.wait() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Something broke on our end. Try again in a moment.");
      setState("done");
      setText("");
    } catch (x) {
      setState("idle");
      setErr((x as Error).message);
      ts.current?.reset();
    }
  }

  return (
    <section id="request" className={`band ${a.tone} pad scroll-mt-24`} aria-labelledby={`${id}-h`}>
      <div className="shell grid items-start gap-10 lg:grid-cols-[1fr_1fr]">
        <div className="grid gap-4">
          <div className="flex items-end gap-6">
            <div>
              <h2 id={`${id}-h`} className="h2">
                {a.heading}
              </h2>
              <p className="mt-3 max-w-[460px]">{a.line}</p>
            </div>
            <div className="hidden w-[110px] shrink-0 sm:block">
              <Character id={a.character} />
            </div>
          </div>
          {state === "done" ? (
            <p role="status" className="flex items-center gap-3 rounded-[20px] bg-white p-5 font-bold text-indigo">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-mint">
                <Icon name="check" size={15} />
              </span>
              Got it. Harsh reads every request. It shows here once he&apos;s seen it, so others can vote for it.
            </p>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-3">
              <label htmlFor={`${id}-t`} className="sr-only">
                {a.heading}
              </label>
              <textarea id={`${id}-t`} className="field" rows={3} maxLength={300} placeholder={a.box} value={text} onChange={(e) => (setText(e.target.value), setErr(null))} />
              <div className="flex flex-col gap-3 sm:flex-row">
                <label className="sr-only" htmlFor={`${id}-n`}>
                  Your name (optional)
                </label>
                <input id={`${id}-n`} className="field min-w-0 flex-1" placeholder="Your name (optional)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                <button type="submit" className="btn btn-main shrink-0" disabled={state === "sending"}>
                  {state === "sending" ? "Sending…" : "Send it"}
                </button>
              </div>
              <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>
              <Turnstile ref={ts} />
              {err ? (
                <p role="alert" className="text-[0.95rem] font-bold">
                  {err}
                </p>
              ) : null}
            </form>
          )}
        </div>
        {list.length ? (
          <div className="grid gap-3">
            <p className="label">Already asked. Vote instead of asking again.</p>
            <ul className="grid gap-2">
              {list.map((r) => (
                <li key={r.id} className="card flex items-center gap-4 !bg-white p-4 text-indigo">
                  <button
                    type="button"
                    onClick={() => vote(r)}
                    disabled={r.voted || r.status === "done"}
                    aria-pressed={r.voted}
                    aria-label={r.voted ? `You voted. ${r.votes} votes` : `Vote for this. ${r.votes} votes`}
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] text-[0.85rem] font-extrabold leading-none ${r.voted ? "bg-indigo text-white" : "bg-offwhite hover:bg-paleyellow"}`}
                  >
                    <span aria-hidden>▲</span>
                    {r.votes}
                  </button>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{r.body}</span>
                    {r.status !== "open" ? (
                      <span className="mt-1 inline-flex items-center gap-2 text-[0.85rem] font-bold">
                        <span className={`rounded-full px-2 py-0.5 ${r.status === "done" ? "bg-mint" : "bg-paleyellow"}`}>{r.status === "done" ? "Done" : "Planned"}</span>
                        {r.status === "done" && r.link ? (
                          <Link href={r.link} className="link">
                            Read it
                          </Link>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** One line, an email box and a button. */
export function NewsletterStrip() {
  return (
    <section className="band on-yellow py-10" aria-label="Newsletter">
      <div className="shell flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-10">
        <p className="h4 md:max-w-[420px]">One short letter every two weeks: what moved in marketing.</p>
        <div className="w-full md:max-w-[520px]">
          <NewsletterForm location="strip" label="Your email" />
        </div>
      </div>
    </section>
  );
}

export function PageEnd({ kind, slug }: { kind: Kind; slug: string }) {
  return (
    <>
      {slug !== "index" ? (
        <section className="band on-offwhite border-t border-indigo/10 py-8" aria-label="Did this help?">
          <div className="shell">
            <Helpful kind={kind} slug={slug} />
          </div>
        </section>
      ) : null}
      <RequestBox kind={kind} />
      <section id="comments" className="band on-offwhite pad">
        <div className="shell">
          <div className="max-w-[860px]">
            <Comments kind={kind} slug={slug} className="" />
          </div>
        </div>
      </section>
      <NewsletterStrip />
    </>
  );
}
