/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import type { Kind, Pic } from "@/content/types";
import { CharacterArt, type CharacterId } from "@/components/brand/Character";
import { faceFor } from "./FaceArt";

/*
 * Card picture (round 2 "Pictures"). With a picture: it fills the shape, with its
 * important spot kept in view. Without one: the section's colour, pattern and
 * character, with an expression picked from the item so cards still differ.
 * Never an empty grey box.
 */
const LOOK: Record<Kind | "masterclasses", { bg: string; pat: string; character: CharacterId }> = {
  masterclasses: { bg: "bg-yellow", pat: "pat-masterclasses", character: "miss-deck" },
  blog: { bg: "bg-lilac", pat: "pat-blog", character: "nib" },
  automations: { bg: "bg-mint", pat: "pat-automations", character: "cog" },
  "ai-edge": { bg: "bg-blue", pat: "pat-ai", character: "zed" },
  templates: { bg: "bg-pink", pat: "pat-templates", character: "copycat" },
};

const optimisable = (src: string) => /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src) && !/\.svg($|\?)/i.test(src);

export function CardArt({
  kind,
  seed,
  image,
  className = "",
  sizes = "(min-width: 768px) 33vw, 100vw",
  place = "center",
}: {
  kind: Kind | "masterclasses";
  seed: string;
  image?: Pic;
  className?: string;
  sizes?: string;
  /** Where the character sits when there is no picture (templates keep the top free for the name). */
  place?: "center" | "bottom";
}) {
  const look = LOOK[kind];
  if (image?.src) {
    const pos = image.focus ? `${image.focus.x}% ${image.focus.y}%` : "50% 50%";
    return (
      <div className={`relative overflow-hidden ${look.bg} ${className}`}>
        {optimisable(image.src) ? (
          <Image src={image.src} alt={image.alt} fill sizes={sizes} className="object-cover" style={{ objectPosition: pos }} />
        ) : (
          <img src={image.src} alt={image.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: pos }} />
        )}
      </div>
    );
  }
  const f = faceFor(seed);
  const face = { eyes: f.eyes || "look", mouth: f.mouth, extra: f.extra };
  return (
    <div aria-hidden className={`pattern ${look.pat} relative overflow-hidden ${look.bg} ${className}`}>
      <div className={`absolute left-1/2 w-[38%] max-w-[150px] -translate-x-1/2 ${place === "bottom" ? "bottom-[6%]" : "top-1/2 -translate-y-1/2"}`}>
        <CharacterArt id={look.character} face={face} still />
      </div>
    </div>
  );
}
