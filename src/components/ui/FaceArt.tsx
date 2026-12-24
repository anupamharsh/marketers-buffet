/* eslint-disable @next/next/no-img-element */
import { CHARACTER_DATA } from "@/content/character-data";

/**
 * Card artwork (design 01): a big face on a flat colour, made from the same face
 * parts as the characters. Picked from the item's slug so every card is
 * different but stable. A real cover image, when set, replaces it.
 */
const EYES = ["look", "heart", "star", "wide", "side", "happy", "money", "dizzy", "bored", "angry", "cross"];
const MOUTHS = ["wobble", "smile", "smirk", "laugh", "teeth", "oh", "tongue", "fang", "gum", "flat"];
const EXTRAS = ["", "", "", "", "shades", "round", "starg"];
const TONES = { orange: "#FF6A3D", mint: "#9FE8C0", yellow: "#FFC72C", lilac: "#D9C8FF", pink: "#FF9AD5", blue: "#2B4BEA", offwhite: "#F7F5F0" } as const;
export type ArtTone = keyof typeof TONES;
const faces = CHARACTER_DATA.faces as unknown as Record<string, number[]>;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function faceFor(seed: string) {
  const h = hash(seed);
  const extra = EXTRAS[(h >>> 8) % EXTRAS.length];
  return { eyes: extra ? "" : EYES[h % EYES.length], mouth: MOUTHS[(h >>> 4) % MOUTHS.length], extra };
}

export function FaceArt({
  seed,
  tone,
  image,
  className = "",
  face,
}: {
  seed: string;
  tone: ArtTone;
  image?: { src: string; alt: string };
  className?: string;
  face?: { eyes?: string; mouth?: string; extra?: string };
}) {
  if (image) {
    return (
      <div className={`relative overflow-hidden ${className}`} style={{ background: TONES[tone] }}>
        <img src={image.src} alt={image.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    );
  }
  const f = { ...faceFor(seed), ...face };
  const part = (file: string, w: number, y: number) => {
    const d = faces[file];
    if (!d) return null;
    const h = w * (d[3] / d[2]);
    return <image href={`/characters/faces/${file}.svg`} x={50 - w / 2} y={y - h / 2} width={w} height={h} />;
  };
  return (
    <div aria-hidden className={`relative overflow-hidden ${className}`} style={{ background: TONES[tone] }}>
      <svg viewBox="0 0 100 56" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet">
        {f.extra ? part(`extra-${f.extra}`, 52, 20) : f.eyes ? part(`eyes-${f.eyes}`, 40, 20) : null}
        {f.mouth ? part(`mouth-${f.mouth}`, 22, 42) : null}
      </svg>
    </div>
  );
}
