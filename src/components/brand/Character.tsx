"use client";
import { useState } from "react";
import { CHARACTER_DATA } from "@/content/character-data";

export type CharacterId = "buff" | "nib" | "cog" | "cog-sitting" | "zed" | "copycat" | "miss-deck" | "kabu" | "tring" | "boo";
type Face = { eyes: string; mouth: string; extra: string };
type Pos = { centreX: number; eyesY: number; mouthY: number; eyesWidth: number; mouthWidth: number; extraWidth: number; default: Face; tapped: Face };

/** Display names for the accessible label (handoff: "Nib, tap to change expression"). */
export const CHARACTER_NAMES: Record<CharacterId, string> = {
  buff: "Buff",
  nib: "Nib",
  cog: "Cog",
  "cog-sitting": "Cog",
  zed: "Zed",
  copycat: "Copycat",
  "miss-deck": "Miss Deck",
  kabu: "Kabu",
  tring: "Tring",
  boo: "Boo",
};

const positions = CHARACTER_DATA.positions as unknown as Record<string, Pos>;
const bodies = CHARACTER_DATA.bodies as unknown as Record<string, number[]>;
const faces = CHARACTER_DATA.faces as unknown as Record<string, number[]>;

/** One face part (eyes, mouth or extra) placed on the body using the client's face-positions.json. */
function Part({ file, cx, cy, width, box }: { file: string; cx: number; cy: number; width: number; box: number[] }) {
  const f = faces[file];
  if (!f) return null;
  const [bx, by, bw, bh] = box;
  const w = (width / 100) * bw;
  const h = w * (f[3] / f[2]);
  const x = bx + (cx / 100) * bw - w / 2;
  const y = by + (cy / 100) * bh - h / 2;
  return <image href={`/characters/faces/${file}.svg`} x={x} y={y} width={w} height={h} />;
}

export function CharacterArt({ id, face, className = "" }: { id: CharacterId; face: Face; className?: string }) {
  const box = bodies[id];
  const p = positions[id];
  return (
    <svg viewBox={box.join(" ")} className={`block h-auto w-full ${className}`} aria-hidden>
      <image href={`/characters/${id}.svg`} x={box[0]} y={box[1]} width={box[2]} height={box[3]} />
      {p ? (
        <>
          {face.eyes ? <Part file={`eyes-${face.eyes}`} cx={p.centreX} cy={p.eyesY} width={p.eyesWidth} box={box} /> : null}
          {face.mouth ? <Part file={`mouth-${face.mouth}`} cx={p.centreX} cy={p.mouthY} width={p.mouthWidth} box={box} /> : null}
          {face.extra ? <Part file={`extra-${face.extra}`} cx={p.centreX} cy={p.eyesY} width={p.extraWidth} box={box} /> : null}
        </>
      ) : null}
    </svg>
  );
}

/**
 * A page character (handoff): resting face, reacts on hover, holds the reaction
 * after a tap, and goes back to rest on the next tap. A real button for keyboard
 * and screen readers. With reduced motion, only the face changes (no lift).
 */
export function Character({
  id,
  className = "",
  onToggle,
  label,
}: {
  id: CharacterId;
  className?: string;
  /** Called with the new tapped state (the homepage uses it to swap Buff AI's quick questions). */
  onToggle?: (tapped: boolean) => void;
  label?: string;
}) {
  const p = positions[id];
  const [tapped, setTapped] = useState(false);
  const [hover, setHover] = useState(false);
  const face = tapped || hover ? p.tapped : p.default;
  const name = CHARACTER_NAMES[id];
  return (
    <button
      type="button"
      className={`character group block bg-transparent p-0 ${className}`}
      aria-pressed={tapped}
      aria-label={label ?? `${name}, tap to change expression`}
      onClick={() => {
        const next = !tapped;
        setTapped(next);
        onToggle?.(next);
      }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <CharacterArt id={id} face={face} className="transition-transform duration-200 ease-out group-hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0" />
    </button>
  );
}
