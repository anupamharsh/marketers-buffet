"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { GOALS, STAGES, STUCK_MAX, TIMES, TOPICS, answered, cleanStuck, type Answers } from "@/content/for-you";
import { picks, type Candidate } from "@/lib/for-you";
import { useForYou } from "@/lib/for-you-store";
import { Character, CharacterArt } from "@/components/brand/Character";
import { toast } from "@/components/ui/Toaster";

/*
 * For you (designs 11 to 16): five optional questions, then three groups of
 * three picks, each card with one reason. Every question can be skipped, and
 * so can the whole thing. Asked again only on "Change my answers".
 */

type Draft = Omit<Answers, "v" | "at">;
const EMPTY: Draft = { topics: [] };
const Q = [
  { title: "What are you up to right now?", hint: "Pick one.", key: "stage", many: false, options: STAGES.map((s) => ({ id: s.id, label: s.label })) },
  { title: "What do you work on?", hint: "Pick as many as you like.", key: "topics", many: true, options: TOPICS.map((t) => ({ id: t.id, label: t.label })) },
  { title: "What would help most this month?", hint: "Pick one.", key: "goal", many: false, options: GOALS.map((g) => ({ id: g.id, label: g.label })) },
  { title: "How long do you usually have?", hint: "Pick one.", key: "time", many: false, options: TIMES.map((t) => ({ id: t.id, label: t.label })) },
  { title: "What are you stuck on this week?", hint: "One line is plenty.", key: "stuck", many: false, options: [] },
] as const;

const TONE: Record<Candidate["tone"], string> = { lilac: "on-lilac", mint: "on-mint", blue: "on-blue", pink: "on-pink", yellow: "on-yellow" };

export function ForYouApp({ candidates }: { candidates: Candidate[] }) {
  const id = useId();
  const { ready, answers, done, save, forget } = useForYou();
  const [mode, setMode] = useState<"loading" | "questions" | "results">("loading");
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const qHeading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // First visit: questions. Answered (or skipped) before: straight to the picks.
  useEffect(() => {
    if (!ready || mode !== "loading") return;
    setMode(answers && (answered(answers) || answers.skipped) ? "results" : "questions");
  }, [ready, answers, mode]);

  useEffect(() => {
    if (!moved.current) return;
    (mode === "questions" ? qHeading : heading).current?.focus();
  }, [mode, step]);

  const go = (m: "questions" | "results", s = 0) => {
    moved.current = true;
    setMode(m);
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  async function finish(d: Draft) {
    setBusy(true);
    try {
      const stuck = cleanStuck(d.stuck);
      const a = await save({ v: 1, ...d, stuck: stuck || undefined, stuckAt: stuck ? new Date().toISOString() : undefined, skipped: undefined, at: new Date().toISOString() });
      // Answers in groups for the dashboard. Counts only, nothing about the visitor.
      fetch("/api/for-you/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answers: { ...a, stuck: a.stuck ? "x" : undefined } }) }).catch(() => {});
      go("results");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function skipAll() {
    setBusy(true);
    try {
      await save({ v: 1, topics: [], skipped: true, at: new Date().toISOString() });
      fetch("/api/for-you/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answers: { topics: [], skipped: true } }) }).catch(() => {});
      go("results");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function forgetAll() {
    setBusy(true);
    try {
      await forget();
      setDraft(EMPTY);
      toast("Done. Your answers are gone.");
      go("questions");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const has = answered(answers);
  const groups = useMemo(() => picks(candidates, has ? answers : null, new Set(done)), [candidates, answers, has, done]);

  if (mode === "loading") {
    return (
      <div className="shell pb-24 pt-8" aria-busy="true">
        <p className="h1 opacity-0">Tell Buff a bit about you.</p>
      </div>
    );
  }

  if (mode === "results") {
    return (
      <div className="shell pb-20 pt-8 md:pb-24">
        <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <h1 ref={heading} tabIndex={-1} className="h1 outline-none">
              {has ? "Picked for you." : "What most people read."}
            </h1>
            <p className="mt-4 max-w-[440px]">{has ? "Buff matched these to your answers. Every card says why it is here." : "The most-read posts, tools and templates from the last 28 days."}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <button
                type="button"
                className="btn btn-second"
                onClick={() => {
                  setDraft(answers ? { stage: answers.stage, topics: answers.topics, goal: answers.goal, time: answers.time, stuck: answers.stuck } : EMPTY);
                  go("questions");
                }}
              >
                {has ? "Change my answers" : "Answer the questions"}
              </button>
              {has ? (
                <button type="button" className="link small" disabled={busy} onClick={forgetAll}>
                  Forget my answers
                </button>
              ) : null}
            </div>
          </div>
          <div aria-hidden className="hidden w-[150px] justify-self-end md:block">
            <CharacterArt id="buff" face={{ eyes: "heart", mouth: "", extra: "" }} />
          </div>
        </div>

        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`${id}-${g.id}`} className="mt-12">
            <h2 id={`${id}-${g.id}`} className="h3">
              {g.title}
            </h2>
            {g.items.length ? (
              <ul className="mt-5 grid gap-5 md:grid-cols-3">
                {g.items.map((c) => (
                  <li key={c.key}>
                    <Link href={c.href} className="card group flex h-full flex-col">
                      <span className={`${TONE[c.tone]} label border-b-4 border-indigo px-5 py-3`}>{c.label}</span>
                      <span className="flex flex-1 flex-col gap-3 p-5">
                        <span className="h4 transition-colors group-hover:text-blue">{c.title}</span>
                        <span className="mt-auto text-[0.95rem] transition-colors group-hover:text-blue">{c.reason}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4">You&apos;ve opened everything here already. New ones land every week.</p>
            )}
          </section>
        ))}
      </div>
    );
  }

  const q = Q[step];
  const last = step === Q.length - 1;
  const next = () => (last ? finish(draft) : go("questions", step + 1));
  const skipOne = () => {
    const d = { ...draft, [q.key]: q.key === "topics" ? [] : undefined };
    setDraft(d);
    if (last) finish(d);
    else go("questions", step + 1);
  };

  return (
    <div className="shell pb-20 pt-8 md:pb-24">
      <h1 className="h1">Tell Buff a bit about you.</h1>
      <p className="mt-4 max-w-[440px]">Five quick questions, all optional. Your answers only decide what we show you first.</p>
      <div className="mt-8 grid items-center gap-10 lg:grid-cols-[minmax(0,640px)_1fr]">
        <form
          className="on-offwhite soft p-6 sm:p-7"
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <p className="label">
              Question {step + 1} of {Q.length}
            </p>
            <div className="flex gap-1.5" aria-hidden>
              {Q.map((_, i) => (
                <span key={i} className={`h-1.5 w-6 rounded-full ${i <= step ? "bg-blue" : "bg-lilac"}`} />
              ))}
            </div>
          </div>
          <h2 ref={qHeading} tabIndex={-1} id={`${id}-q`} className="h3 mt-4 outline-none">
            {q.title}
          </h2>
          <p className="mt-1" id={`${id}-hint`}>
            {q.hint}
          </p>

          {q.key === "stuck" ? (
            <label className="mt-5 grid gap-2">
              <span className="label">In your own words</span>
              <input
                className="field"
                value={draft.stuck ?? ""}
                maxLength={STUCK_MAX}
                placeholder="Our cost per lead doubled"
                onChange={(e) => setDraft({ ...draft, stuck: e.target.value })}
                aria-describedby={`${id}-priv`}
              />
              <span id={`${id}-priv`} className="text-[0.85rem] font-semibold">
                We remove emails and phone numbers, and forget this line after 90 days.
              </span>
            </label>
          ) : (
            <div role={q.many ? "group" : "radiogroup"} aria-labelledby={`${id}-q`} aria-describedby={`${id}-hint`} className="mt-5 flex flex-wrap gap-2">
              {q.options.map((o) => {
                const cur = draft[q.key as "stage" | "topics" | "goal" | "time"];
                const on = q.many ? (cur as string[]).includes(o.id as string) : cur === o.id;
                return (
                  <button
                    key={String(o.id)}
                    type="button"
                    {...(q.many ? { "aria-pressed": on } : { role: "radio", "aria-checked": on })}
                    className={`pill ${on ? "!bg-indigo !text-white" : "!bg-mint"}`}
                    onClick={() => {
                      if (q.many) {
                        const list = draft.topics;
                        setDraft({ ...draft, topics: on ? list.filter((t) => t !== o.id) : [...list, o.id as Draft["topics"][number]] });
                      } else setDraft({ ...draft, [q.key]: on ? undefined : o.id });
                    }}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <button type="submit" className="btn btn-main" disabled={busy}>
              {last ? "Show my picks" : "Next"}
            </button>
            <button type="button" className="link small" disabled={busy} onClick={skipOne}>
              Skip this one
            </button>
            {step > 0 ? (
              <button type="button" className="link small" disabled={busy} onClick={() => go("questions", step - 1)}>
                Back
              </button>
            ) : null}
          </div>
        </form>
        <div className="hidden w-[190px] justify-self-center lg:block">
          <Character id="buff" />
        </div>
      </div>
      <p className="mt-6 small">
        <button type="button" className="link" disabled={busy} onClick={skipAll}>
          Skip all of it
        </button>{" "}
        and see what most people read.
      </p>
    </div>
  );
}
