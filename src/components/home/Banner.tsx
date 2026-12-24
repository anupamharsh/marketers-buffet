"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { CHARACTER_LINES } from "@/content/site";
import { Character, CHARACTER_NAMES, type CharacterId } from "@/components/brand/Character";
import { LogoIcon } from "@/components/brand/Logo";
import { openSearch } from "@/components/layout/SearchPanel";

/** The crew along the bottom of the banner (design 01), Buff in the middle. */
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

const QUICK = [
  { q: "Find me a read", href: "/blog" },
  { q: "Pick me a template", href: "/templates" },
  { q: "Roast my headline", href: "/blog/the-three-second-hook-test" },
];

/**
 * Homepage banner (designs 01 and 02): yellow, heading, two buttons, the Buff AI
 * bar with three quick questions, and the crew. Tapping a character swaps the
 * quick questions for that character's line and a link to their page; tapping
 * again brings the questions back.
 *
 * Buff AI's chat is step 4. Until then "Ask" opens site search with the question,
 * and the quick questions go to the matching page.
 */
export function Banner({ title1, title2, line }: { title1: string; title2: string; line: string }) {
  const id = useId();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<CharacterId | null>(null);
  const [key, setKey] = useState(0); // remounts the crew so only the latest tapped character stays tapped
  const said = picked ? CHARACTER_LINES[picked] : null;

  function ask(e: FormEvent) {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent("mb:search", { detail: q.trim() }));
    openSearch();
  }

  return (
    <section className="band on-yellow relative overflow-hidden" aria-labelledby="hero-title">
      <div className="shell pt-28 text-center md:pt-32">
        <h1 id="hero-title" className="h1 mx-auto max-w-[12ch]">
          {title1} <span className="block">{title2}</span>
        </h1>
        <p className="lead mx-auto mt-5 max-w-[560px]">{line}</p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/blog" className="btn btn-main">
            Read the blog
          </Link>
          <Link href="/templates" className="btn btn-second">
            Grab a template
          </Link>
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
            QUICK.map((x) => (
              <button key={x.q} type="button" onClick={() => router.push(x.href)} className="pill bg-paleyellow">
                {x.q}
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
            <Character id="buff" onToggle={(on) => setPicked(on ? "buff" : null)} />
          </div>
          <div className="mt-8 grid grid-cols-4 items-end gap-x-3 gap-y-6">
            {CREW.filter((c) => c.id !== "buff").map((c) => (
              <Character key={c.id} id={c.id} onToggle={(on) => setPicked(on ? c.id : null)} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
