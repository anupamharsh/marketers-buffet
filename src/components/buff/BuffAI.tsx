"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { FAIL_TEXT, LIMITS, OPEN_BUFF, QUICK, SELECTION_CHIPS, START_CHIPS, type BuffLink, type BuffResponse, type Intent, type OpenBuff } from "@/lib/buff";
import { useForYou } from "@/lib/for-you-store";
import { Icon } from "@/components/ui/Icon";
import { BuffHead } from "./BuffHead";

/*
 * Buff AI (HANDOFF.md "Buff AI", designs 03 to 05): the roaming circle on every
 * public page and the chat it opens. The homepage bar opens the same chat.
 *  - The 92px circle moves to a new spot near the page edge about every 5 seconds.
 *    It stops on hover, while the chat is open, and with reduced motion.
 *  - Selecting text moves it next to the text with "Ask me about this".
 *  - "Stop roaming" parks it bottom right, remembered in this browser.
 *  - Never on admin, sign-in or checkout. On phones it hides while the chat is open.
 */

type Msg =
  | { id: number; who: "buff"; text: string; links?: BuffLink[]; chips?: string[]; forYou?: boolean }
  | { id: number; who: "user"; text: string }
  | { id: number; who: "quote"; text: string };
type Pos = { x: number; y: number };
type Sel = { text: string; rect: DOMRect };

const SIZE = 92;
const SIZE_PHONE = 72;
const PARK_KEY = "mb-buff-parked";
const HIDDEN = [/^\/admin/, /^\/signin/];
let nextId = 1;

const isPhone = () => window.innerWidth < 768;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const size = () => (isPhone() ? SIZE_PHONE : SIZE);
const parkedSpot = (): Pos => ({ x: window.innerWidth - size() - 20, y: window.innerHeight - size() - 20 });
function edgeSpot(): Pos {
  const s = size();
  const left = Math.random() < 0.5;
  const top = 110;
  const bottom = window.innerHeight - s - 24;
  return { x: left ? 16 : window.innerWidth - s - 16, y: Math.round(top + Math.random() * Math.max(0, bottom - top)) };
}
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), Math.max(lo, hi));

function pageText() {
  const main = document.getElementById("main");
  const t = (main?.innerText ?? "").replace(/\n{2,}/g, "\n").trim();
  return t.slice(0, LIMITS.page);
}

export function BuffAI() {
  const path = usePathname();
  const id = useId();
  const { answers } = useForYou();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [parked, setParked] = useState(false);
  const [hover, setHover] = useState(false);
  const [pos, setPos] = useState<Pos>({ x: -200, y: -200 });
  const [sel, setSel] = useState<Sel | null>(null);
  const [quote, setQuote] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [awaitRoast, setAwaitRoast] = useState(false);
  const [phone, setPhone] = useState(false);
  const [panelTop, setPanelTop] = useState(16);
  const circle = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const hidden = HIDDEN.some((r) => r.test(path));

  useEffect(() => {
    setMounted(true);
    setPhone(isPhone());
    const isParked = localStorage.getItem(PARK_KEY) === "1";
    setParked(isParked);
    setPos(isParked || reduced() ? parkedSpot() : edgeSpot());
    const onResize = () => {
      setPhone(isPhone());
      setPos((p) => ({ x: clamp(p.x, 8, window.innerWidth - size() - 8), y: clamp(p.y, 8, window.innerHeight - size() - 8) }));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Roam: a new edge spot about every 5 seconds.
  useEffect(() => {
    if (!mounted || parked || open || hover || sel || hidden || reduced()) return;
    const t = window.setInterval(() => setPos(edgeSpot()), 5000);
    return () => window.clearInterval(t);
  }, [mounted, parked, open, hover, sel, hidden]);

  // Back to the parked spot when parking, or when a selection goes away while parked.
  useEffect(() => {
    if (mounted && !sel && (parked || reduced())) setPos(parkedSpot());
  }, [mounted, parked, sel]);

  // Text selection: move next to it (desktop) or below it (phone).
  useEffect(() => {
    if (!mounted || hidden) return;
    let t = 0;
    const read = () => {
      const s = window.getSelection();
      const text = s && !s.isCollapsed ? s.toString().replace(/\s+/g, " ").trim() : "";
      if (text.length < 3 || !s || s.rangeCount === 0) return setSel(null);
      const node = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
      if (!node || !node.closest("#main") || node.closest("input, textarea, [data-buff], [contenteditable]")) return setSel(null);
      const rect = s.getRangeAt(0).getBoundingClientRect();
      if (!rect.width && !rect.height) return setSel(null);
      setSel({ text: text.slice(0, LIMITS.selected), rect });
    };
    const onChange = () => {
      window.clearTimeout(t);
      t = window.setTimeout(read, 250);
    };
    document.addEventListener("selectionchange", onChange);
    window.addEventListener("scroll", onChange, { passive: true });
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("selectionchange", onChange);
      window.removeEventListener("scroll", onChange);
    };
  }, [mounted, hidden]);

  useEffect(() => {
    if (!sel || open) return;
    const s = size();
    const r = sel.rect;
    if (isPhone()) setPos({ x: clamp(r.left + r.width / 2 - s / 2, 8, window.innerWidth - s - 8), y: clamp(r.bottom + 12, 8, window.innerHeight - s - 8) });
    else setPos({ x: clamp(r.right + 16, 8, window.innerWidth - s - 16), y: clamp(r.top + r.height / 2 - s / 2, 8, window.innerHeight - s - 8) });
  }, [sel, open]);

  // Place the panel beside the circle on desktop (design 03).
  useLayoutEffect(() => {
    if (!open || phone || !panel.current) return;
    const h = panel.current.offsetHeight;
    setPanelTop(clamp(pos.y - 40, 16, window.innerHeight - h - 16));
  }, [open, phone, pos.y, msgs.length]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: reduced() ? "auto" : "smooth" });
  }, [msgs]);

  const close = useCallback(() => {
    setOpen(false);
    window.setTimeout(() => circle.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  type NewMsg = Msg extends infer M ? (M extends Msg ? Omit<M, "id"> : never) : never;
  const push = (m: NewMsg) => setMsgs((x) => [...x, { ...m, id: nextId++ } as Msg]);

  const ask = useCallback(
    async (intent: Intent, question: string, selected: string) => {
      setBusy(true);
      try {
        const history = msgs
          .filter((m): m is Extract<Msg, { who: "user" | "buff" }> => m.who !== "quote")
          .slice(-LIMITS.turns)
          .map((m) => ({ role: m.who, text: m.text }));
        const r = await fetch("/api/buff", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ intent, question, selected, history, answers, page: { path, title: document.title, text: pageText() } }),
        });
        const d = (await r.json().catch(() => ({ ok: false, message: FAIL_TEXT }))) as BuffResponse;
        if (!d.ok) push({ who: "buff", text: d.message || FAIL_TEXT });
        else
          push({
            who: "buff",
            text: d.text,
            links: d.links,
            chips: selected ? SELECTION_CHIPS.filter((c) => QUICK[c] !== intent) : undefined,
            forYou: (intent === "read" || intent === "template") && !answers,
          });
      } catch {
        push({ who: "buff", text: FAIL_TEXT });
      } finally {
        setBusy(false);
      }
    },
    [msgs, answers, path],
  );

  /** A tapped chip or a typed question. */
  const send = useCallback(
    (label: string, typed = false) => {
      const text = label.trim().slice(0, LIMITS.question);
      if (!text || busy) return;
      push({ who: "user", text });
      if (!typed && QUICK[text] === "roast") {
        setAwaitRoast(true);
        push({ who: "buff", text: "Paste your headline. I'll be honest, not cruel." });
        return;
      }
      const intent: Intent = typed ? (awaitRoast ? "roast" : "ask") : QUICK[text] ?? "ask";
      setAwaitRoast(false);
      void ask(intent, typed || intent === "roast" ? text : "", ["explain", "example", "funnier"].includes(intent) ? quote : typed && quote ? quote : "");
    },
    [busy, awaitRoast, ask, quote],
  );

  const start = useCallback(
    (o: OpenBuff & { selected?: string } = {}) => {
      const selected = o.selected ?? "";
      setQuote(selected);
      setAwaitRoast(false);
      setOpen(true);
      if (selected) {
        setMsgs([
          { id: nextId++, who: "quote", text: selected },
          { id: nextId++, who: "buff", text: "Got it. What should I do with this?", chips: SELECTION_CHIPS },
        ]);
      } else if (!msgs.length || quote) {
        setMsgs([{ id: nextId++, who: "buff", text: "Hi, I am Buff. Pick one, or select any text on the page.", chips: START_CHIPS }]);
      }
      window.getSelection()?.removeAllRanges();
      setSel(null);
      window.setTimeout(() => field.current?.focus(), 30);
    },
    [msgs.length, quote],
  );

  // Opened from the homepage bar or a quick question.
  const pending = useRef<OpenBuff | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      pending.current = (e as CustomEvent<OpenBuff>).detail ?? {};
      start();
    };
    window.addEventListener(OPEN_BUFF, on);
    return () => window.removeEventListener(OPEN_BUFF, on);
  }, [start]);
  useEffect(() => {
    const p = pending.current;
    if (!open || !p) return;
    pending.current = null;
    if (p.question) send(p.question, !p.intent || p.intent === "ask");
  }, [open, send]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = input;
    setInput("");
    send(v, true);
  }

  function toggleParked() {
    const next = !parked;
    setParked(next);
    try {
      if (next) localStorage.setItem(PARK_KEY, "1");
      else localStorage.removeItem(PARK_KEY);
    } catch {}
  }

  if (!mounted || hidden) return null;
  const s = phone ? SIZE_PHONE : SIZE;
  const leftSide = pos.x < window.innerWidth / 2;

  return (
    <div data-buff className="buff">
      {/* The circle */}
      {!(phone && open) ? (
        <div
          className="fixed left-0 top-0 z-[90] transition-transform duration-[1200ms] ease-in-out motion-reduce:transition-none"
          style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
          onPointerEnter={() => setHover(true)}
          onPointerLeave={() => setHover(false)}
        >
          {sel && !open ? (
            <button
              type="button"
              onClick={() => start({ selected: sel.text })}
              className={`pill absolute top-1/2 -translate-y-1/2 whitespace-nowrap !bg-yellow shadow-[0_6px_18px_rgb(26_11_75/0.18)] ${leftSide ? "left-full ml-3" : "right-full mr-3"}`}
              tabIndex={-1}
            >
              Ask me about this
            </button>
          ) : null}
          <button
            ref={circle}
            type="button"
            aria-label={sel && !open ? "Buff AI: ask about the selected text" : "Open Buff AI"}
            aria-expanded={open}
            aria-controls={`${id}-chat`}
            onClick={() => (open ? close() : start(sel ? { selected: sel.text } : {}))}
            className="grid place-items-center rounded-full bg-white shadow-[0_8px_24px_rgb(26_11_75/0.22)] transition-transform duration-150 hover:-translate-y-1 motion-reduce:hover:translate-y-0"
            style={{ width: s, height: s }}
          >
            <BuffHead eyes={sel || open ? "star" : "look"} className="w-[72%]" />
          </button>
        </div>
      ) : null}

      {/* The chat */}
      {open ? (
        <div
          id={`${id}-chat`}
          ref={panel}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${id}-t`}
          className={`on-offwhite fixed z-[95] flex flex-col overflow-hidden shadow-[0_18px_50px_rgb(26_11_75/0.28)] ${
            phone ? "inset-x-0 bottom-0 max-h-[85vh] rounded-t-[28px]" : "max-h-[min(620px,calc(100vh-32px))] w-[380px] rounded-[28px]"
          }`}
          style={phone ? undefined : { top: panelTop, ...(leftSide ? { left: pos.x + s + 16 } : { right: window.innerWidth - pos.x + 16 }) }}
        >
          <div className="on-pink flex items-center justify-between gap-3 px-5 py-3.5">
            <h2 id={`${id}-t`} className="h4">
              Buff AI
            </h2>
            <div className="flex items-center gap-3">
              <button type="button" className="link small" onClick={toggleParked}>
                {parked ? "Let it roam" : "Stop roaming"}
              </button>
              <button type="button" onClick={close} className="grid size-10 place-items-center rounded-full bg-white" aria-label="Close Buff AI">
                <Icon name="x" size={20} />
              </button>
            </div>
          </div>

          <div ref={list} className="flex-1 overflow-y-auto px-4 py-4" aria-live="polite" aria-relevant="additions" aria-busy={busy}>
            <ul className="grid gap-2.5">
              {msgs.map((m) =>
                m.who === "quote" ? (
                  <li key={m.id} className="rounded-[20px] bg-paleyellow px-4 py-3 text-[0.95rem] font-semibold">
                    “{m.text.length > 280 ? `${m.text.slice(0, 280)}…` : m.text}”
                  </li>
                ) : m.who === "user" ? (
                  <li key={m.id} className="max-w-[85%] justify-self-end rounded-[20px] bg-blue px-4 py-2.5 text-[0.95rem] font-semibold text-white">
                    <span className="sr-only">You: </span>
                    {m.text}
                  </li>
                ) : (
                  <li key={m.id} className="grid max-w-[92%] gap-2">
                    <p className="whitespace-pre-line rounded-[20px] bg-lilac px-4 py-3 text-[0.95rem] font-semibold">
                      <span className="sr-only">Buff: </span>
                      {m.text}
                    </p>
                    {m.links?.length ? (
                      <ul className="grid gap-1.5">
                        {m.links.map((l) => (
                          <li key={l.href}>
                            <Link href={l.href} onClick={() => phone && close()} className="flex flex-col rounded-[16px] bg-white px-3.5 py-2.5 shadow-[inset_0_0_0_2px_rgb(26_11_75/0.12)] transition-[filter] hover:brightness-95">
                              <span className="text-[0.78rem] font-extrabold">{l.label}</span>
                              <span className="text-[0.95rem] font-bold leading-snug">{l.title}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {m.forYou ? (
                      <Link href="/for-you" className="link justify-self-start text-[0.9rem]">
                        Better picks: answer five quick questions
                      </Link>
                    ) : null}
                    {m.chips?.length ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {m.chips.map((c) => (
                          <button key={c} type="button" disabled={busy} onClick={() => send(c)} className="pill !min-h-10 !bg-mint !px-4 text-[0.95rem]">
                            {c}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ),
              )}
              {busy ? (
                <li className="w-fit rounded-[20px] bg-lilac px-4 py-3 text-[0.95rem] font-semibold" aria-label="Buff is thinking">
                  <span aria-hidden className="tracking-[0.3em]">…</span>
                </li>
              ) : null}
            </ul>
          </div>

          <form onSubmit={submit} className="flex items-center gap-2 border-t-2 border-indigo/10 px-4 py-3">
            <label htmlFor={`${id}-in`} className="sr-only">
              {awaitRoast ? "Your headline" : "Ask Buff anything"}
            </label>
            <input
              id={`${id}-in`}
              ref={field}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={LIMITS.question}
              placeholder={awaitRoast ? "Paste your headline" : "Or ask me anything"}
              className="field field-lined !min-h-11 flex-1"
              autoComplete="off"
            />
            <button type="submit" className="btn btn-main btn-sm" disabled={busy || !input.trim()}>
              Ask
            </button>
          </form>
          <p className="px-4 pb-3 text-[0.78rem] font-semibold">Answers come from an AI and can be wrong. Don&apos;t share personal details.</p>
        </div>
      ) : null}
    </div>
  );
}
