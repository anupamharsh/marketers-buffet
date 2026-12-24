/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { PlainHeader } from "@/components/layout/PlainHeader";
import { CharacterArt } from "@/components/brand/Character";
import { NotFoundCrew } from "@/components/layout/NotFoundCrew";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

const FOUR = "select-none text-[clamp(9rem,30vw,20rem)] font-extrabold leading-[0.8] tracking-[-0.06em] text-yellow [-webkit-text-stroke:clamp(4px,0.6vw,7px)_#1A0B4B] [paint-order:stroke_fill]";

/** 404 (design 09): pink, "This page ghosted you.", 4 Boo 4 with the hand, the crew and their excuses. Next sends a real 404 status. */
export default function NotFound() {
  return (
    // data-own-header hides the main menu (globals.css); this page has its own small header like the design.
    <div data-own-header>
      <div className="on-pink relative overflow-hidden">
        <PlainHeader note="Error 404" />
        <div className="shell pt-6 text-center md:pt-4">
          <h1 className="h1">This page ghosted you.</h1>
          <p className="mx-auto mt-4 max-w-[420px]">It was here. It saw your message. It left. Ask the team below, everyone has an excuse.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn btn-main">
              Take me home
            </Link>
            <Link href="/blog" className="btn btn-second">
              Read something instead
            </Link>
          </div>
        </div>
        <div className="relative">
          <div aria-hidden className="shell flex items-end justify-center gap-[clamp(4px,1.5vw,20px)] pb-8 pt-10 md:pt-12">
            <span className={FOUR}>4</span>
            <span className="float block w-[clamp(110px,20vw,210px)]">
              <CharacterArt id="boo" face={{ eyes: "bored", mouth: "tongue", extra: "" }} />
            </span>
            <span className={FOUR}>4</span>
          </div>
          <img src="/characters/404-hand.svg" alt="" aria-hidden className="absolute right-0 top-[18%] hidden w-[clamp(180px,22vw,320px)] translate-x-[8%] lg:block" />
        </div>
      </div>
      <NotFoundCrew />
    </div>
  );
}
