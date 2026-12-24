"use client";
import { useState } from "react";
import { EXCUSES } from "@/content/site";
import { Character, CHARACTER_NAMES, type CharacterId } from "@/components/brand/Character";

const CREW: CharacterId[] = ["nib", "cog", "zed", "copycat", "miss-deck", "kabu", "tring"];

/**
 * 404 (designs 09 and 10): the speech bubble under the big 404, and the crew
 * on the blue band. Tapping a character swaps the bubble to their excuse.
 */
export function NotFoundCrew() {
  const [who, setWho] = useState<CharacterId>("copycat");
  return (
    <>
      <div className="on-pink">
        <div className="shell pb-10 md:pb-12">
          <p aria-live="polite" className="mx-auto w-fit max-w-full rounded-[28px] bg-white px-6 py-4 text-center text-[clamp(1.25rem,2.4vw,1.5rem)] font-extrabold leading-[1.3] tracking-[-0.02em] sm:rounded-full sm:px-7">
            <span className="text-blue">{CHARACTER_NAMES[who]}:</span> {EXCUSES[who]}
          </p>
        </div>
      </div>
      <section className="band on-blue border-t-[5px] border-indigo" aria-label="Ask the team">
        <ul className="shell grid grid-cols-4 gap-x-4 gap-y-8 py-10 sm:grid-cols-7 sm:gap-6 md:py-12">
          {CREW.map((id) => (
            <li key={id} className="mx-auto w-full max-w-[120px]">
              <Character id={id} label={`${CHARACTER_NAMES[id]}, tap for their excuse`} onToggle={() => setWho(id)} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
