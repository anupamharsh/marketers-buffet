"use client";
import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { CHARACTER_LINES } from "@/content/site";
import { Character, CHARACTER_NAMES, type CharacterId } from "@/components/brand/Character";
import { LogoIcon } from "@/components/brand/Logo";
import { openBuff, QUICK } from "@/lib/buff";
import { Band, Btn, Txt, useSec, useTxtValue } from "@/components/page/Section";

/** The crew along the bottom of the banner (design 01), Buff in the middle. */
/** Round 2: the name and page shown above each banner character on hover, focus or first tap. */
const TAGS: Record<string, string> = {
  copycat: "Copycat, Templates",
  nib: "Nib, Blog",
  cog: "Cog, Automations",
  "miss-deck": "Miss Deck, Masterclasses",
  buff: "Buff, the logo",
  kabu: "Kabu, Newsletter",
  zed: "Zed, AI in Marketing",
  tring: "Tring, Book a Call",
  boo: "Boo, the 404 page",
};

const CREW: { id: CharacterId; w: string; cls?: string }[] = [
  { id: "copycat", w: "w-[10%]" },
  { id: "nib", w: "w-[9.5%]" },
  { id: "cog", w: "w-[10%]" },
  { id: "miss-deck", w: "w-[10%]" },
  { id: "buff", w: "w-[15%]", cls: "-mb-[1%]" },
  { id: "kabu", w: "w-[9.5%]" },
  { id: "zed", w: "w-[10.5%]" },
  { id: "tring", w: "w-[9.5%]" },
  { id: "boo", w: "w-[10%]" },
];


/**
 * Homepage banner (designs 01 and 02): yellow, heading, two buttons, the Buff AI
 * bar with three quick questions, and the crew. Tapping a character swaps the
 * quick questions for that character's line and a link to their page; tapping
 * again brings the questions back.
 *
 * "Ask" and the quick questions open the Buff AI chat with the question already sent.
 * The quick questions are editable in the admin (Site text › Buff AI).
 */
export function Banner({ title, line, quick }: { title: string; line: string; quick: string[] }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<CharacterId | null>(null);
  const [key, setKey] = useState(0); // remounts the crew so only the latest tapped character stays tapped
  const said = picked ? CHARACTER_LINES[picked] : null;
  const s = useSec();
  const heading = useTxtValue("title", title, "home.hero.title");

  function ask(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    openBuff({ question: q.trim() });
    setQ("");
  }

  return (
    <Band tone="yellow" pattern="pat-rays" className="relative overflow-hidden" aria-labelledby="hero-title">
      <div className="shell pt-28 text-center md:pt-32" style={s.alignStyle}>
        {/* Line breaks come only from the admin (Enter in Site text › Hero headline). */}
        {/* Line breaks come only from the admin (Enter in Site text › Hero headline). On small
            screens the text shrinks just enough for the longest line to fit (Manrope 800 with this
            tracking is about 0.47em a character; 0.5 leaves a margin), but never below 1.75rem,
            so a very long line still wraps instead of becoming tiny. */}
        <Txt
          as="h1"
          id="hero-title"
          slot="title"
          copyKey="home.hero.title"
          def={title.trim()}
          className="h1 mx-auto block max-w-[1100px] whitespace-pre-line"
          style={{ fontSize: `min(clamp(2.5rem, 5.6vw, 4.5rem), max(1.75rem, calc((100vw - 2.5rem) / ${(Math.max(...heading.trim().split("\n").map((l) => l.trim().length), 1) * 0.5).toFixed(2)})))` }}
        />
        <Txt as="p" slot="line" copyKey="home.hero.line" def={line} className="lead mx-auto mt-5 block max-w-[560px]" />
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Btn slot="main" def={{ label: "Read the blog", href: "/blog", style: "main" }} />
          <Btn slot="second" def={{ label: "Grab a template", href: "/templates", style: "second" }} />
        </div>

        {/* Buff AI bar */}
        <form onSubmit={ask} className="mx-auto mt-8 flex max-w-[620px] items-center gap-3 rounded-full bg-white py-2 pl-3 pr-2 text-left sm:pl-4" role="search" aria-label="Buff AI">
          <LogoIcon className="h-9 w-auto shrink-0 sm:h-10" />
          <span className="small hidden shrink-0 sm:inline">Buff AI</span>
          <label htmlFor={`${id}-q`} className="sr-only">
            Ask Buff AI anything
          </label>
          <input id={`${id}-q`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask me anything" className="min-h-11 min-w-0 flex-1 bg-transparent px-1 font-semibold outline-none placeholder:font-medium placeholder:text-indigo/55" maxLength={300} />
          <button type="submit" className="btn btn-sm shrink-0 bg-pink">
            Ask
          </button>
        </form>

        <div className="mt-4 flex min-h-11 flex-wrap items-center justify-center gap-2" aria-live="polite">
          {said ? (
            <p className="small">
              <b className="font-extrabold">{CHARACTER_NAMES[picked!]}:</b> {said.line}{" "}
              <Link href={said.href} className="link ml-1">
                {said.cta}
              </Link>
            </p>
          ) : (
            quick.map((x) => (
              <button key={x} type="button" onClick={() => openBuff({ intent: QUICK[x] ?? "ask", question: x })} className="pill bg-paleyellow">
                {x}
              </button>
            ))
          )}
        </div>
      </div>

      {/* The crew */}
      <div key={key} className="shell mt-10 md:mt-14">
        <div className="hidden items-end justify-between md:flex">
          {CREW.map((c) => (
            <div key={c.id} className={`${c.w} ${c.cls ?? ""}`}>
              <Character
                id={c.id}
                tag={TAGS[c.id]}
                onToggle={(on) => {
                  if (on && picked && picked !== c.id) {
                    setPicked(c.id);
                    setKey((k) => k + 1);
                  } else setPicked(on ? c.id : null);
                }}
              />
            </div>
          ))}
        </div>
        {/* Phone: Buff on top, then two rows of four (design 01, phone) */}
        <div className="md:hidden">
          <div className="mx-auto w-[52%]">
            <Character id="buff" tag={TAGS.buff} onToggle={(on) => setPicked(on ? "buff" : null)} />
          </div>
          <div className="mt-8 grid grid-cols-4 items-end gap-x-3 gap-y-6">
            {CREW.filter((c) => c.id !== "buff").map((c) => (
              <Character key={c.id} id={c.id} tag={TAGS[c.id]} onToggle={(on) => setPicked(on ? c.id : null)} />
            ))}
          </div>
        </div>
      </div>
    </Band>
  );
}
