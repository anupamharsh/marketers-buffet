"use client";
import { useEffect, useId, useRef, useState } from "react";
import { CHARACTER_DATA } from "@/content/character-data";
import { MOVING } from "@/content/moving-characters";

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

// Width of the face pieces drawn in the moving files (their own viewBox): eyes 160, mouth 120, glasses 220.
const PIECE_W = { eyes: 160, mouth: 120, extra: 220 } as const;

/** A face piece as SVG markup, centred where the client's file had its own piece. */
function piece(kind: keyof typeof PIECE_W, file: string, slot: number[] | null, fallback?: { cx: number; cy: number; w: number }) {
  const f = faces[file];
  if (!f) return "";
  let cx: number, cy: number, w: number;
  if (slot) {
    const [x, y, sw, sh] = slot;
    cx = x + sw / 2;
    cy = y + sh / 2;
    w = sw * (f[2] / PIECE_W[kind]);
  } else if (fallback) {
    ({ cx, cy, w } = fallback);
  } else return "";
  const h = w * (f[3] / f[2]);
  return `<image href="/characters/faces/${file}.svg" x="${(cx - w / 2).toFixed(1)}" y="${(cy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/>`;
}

/** Same hash on server and browser, so each copy starts its movement at a different moment without a hydration mismatch. */
function delayFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 33 + seed.charCodeAt(i)) >>> 0;
  return -((h % 4000) / 1000);
}

/**
 * Round 2: every character moves a little when idle (the client's moving files: blink,
 * sway, steam...). The SVG goes into the page so the face can still change. Each copy
 * starts at a different moment, pauses when off screen, and stops with reduced motion.
 */
function MovingArt({ id, face, className }: { id: CharacterId; face: Face; className: string }) {
  const m = MOVING[id];
  const p = positions[id];
  const box = bodies[id];
  const uid = useId();
  const ref = useRef<SVGSVGElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setPaused(!e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const eyesSlot = m.slots.eyes;
  const eyesCx = eyesSlot[0] + eyesSlot[2] / 2;
  const eyesCy = eyesSlot[1] + eyesSlot[3] / 2;
  const html = m.markup
    .replace("%%EYES%%", face.eyes ? piece("eyes", `eyes-${face.eyes}`, eyesSlot) : "")
    .replace("%%MOUTH%%", face.mouth ? piece("mouth", `mouth-${face.mouth}`, m.slots.mouth, p ? { cx: box[0] + (p.centreX / 100) * box[2], cy: box[1] + (p.mouthY / 100) * box[3], w: (p.mouthWidth / 100) * box[2] } : undefined) : "")
    .replace("%%EXTRA%%", face.extra ? piece("extra", `extra-${face.extra}`, m.slots.extra, { cx: eyesCx, cy: eyesCy, w: ((p?.extraWidth ?? 40) / 100) * box[2] }) : "");

  return (
    <svg
      ref={ref}
      viewBox={m.viewBox}
      className={`mv block h-auto w-full ${paused ? "mv-paused" : ""} ${className}`}
      style={{ "--mv-delay": `${delayFor(id + uid)}s` } as React.CSSProperties}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function CharacterArt({ id, face, className = "", still = false }: { id: CharacterId; face: Face; className?: string; still?: boolean }) {
  if (!still && MOVING[id]) return <MovingArt id={id} face={face} className={className} />;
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
 * `tag` (round 2, banner only): a small white label above the head on hover,
 * keyboard focus, and on phones the first tap.
 */
export function Character({
  id,
  className = "",
  onToggle,
  label,
  tag,
  face: rest,
}: {
  id: CharacterId;
  /** Page editor: a different resting face */
  face?: { eyes?: string; mouth?: string };
  className?: string;
  /** Called with the new tapped state (the homepage uses it to swap Buff AI's quick questions). */
  onToggle?: (tapped: boolean) => void;
  label?: string;
  tag?: string;
}) {
  const p = positions[id];
  const [tapped, setTapped] = useState(false);
  const [hover, setHover] = useState(false);
  const resting = rest?.eyes || rest?.mouth ? { ...p.default, ...(rest.eyes ? { eyes: rest.eyes, extra: "" } : {}), ...(rest.mouth ? { mouth: rest.mouth } : {}) } : p.default;
  const face = tapped || hover ? p.tapped : resting;
  const name = CHARACTER_NAMES[id];
  return (
    <button
      type="button"
      className={`character group relative block bg-transparent p-0 ${className}`}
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
      {tag ? (
        <span
          aria-hidden
          className={`pointer-events-none absolute bottom-full left-1/2 z-[2] mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-[0.8rem] font-extrabold text-indigo shadow-[0_6px_18px_rgb(26_11_75/0.14)] transition-opacity duration-150 ${
            hover || tapped ? "opacity-100" : "opacity-0"
          }`}
        >
          {tag}
        </span>
      ) : null}
      <CharacterArt id={id} face={face} className="transition-transform duration-200 ease-out group-hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0" />
    </button>
  );
}
