"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { COLOR_HEX, TYPES, type ButtonConf, type SectionConf, type TextStyle, type Tone } from "@/content/page-layout";
import { Character, type CharacterId } from "@/components/brand/Character";
import { Tail } from "@/components/ui/Tail";
import { StickerLayer } from "./Stickers";
import { toEditor, useEdit } from "./store";
import type { StickerMap } from "@/content/sticker-lib";

/*
 * Building blocks for sections the page editor can change. A section reads its changes
 * (background, pattern, character, words, styles, buttons, stickers) through useSec();
 * anything not changed falls back to the design the component passes in.
 */

type Ctx = { conf: SectionConf; now: string };
/** The sticker library, so placements show the sticker's current file. */
export const StickerMapCtx = createContext<StickerMap>({});
const SecCtx = createContext<Ctx | null>(null);

export function SectionProvider({ conf, now, children }: { conf: SectionConf; now: string; children: ReactNode }) {
  return <SecCtx.Provider value={{ conf, now }}>{children}</SecCtx.Provider>;
}

const TAIL_TONES = ["yellow", "lilac", "mint", "blue", "pink", "offwhite", "indigo"] as const;

export function useSec() {
  const c = useContext(SecCtx);
  const conf = c?.conf ?? { id: "x", type: "fixed" };
  const info = TYPES[conf.type] ?? { label: "" };
  return {
    conf,
    now: c?.now ?? "",
    tone: (d: Tone) => conf.tone ?? d,
    /** The character, its resting face, nudge and side. */
    char(d: CharacterId) {
      const ch = conf.character ?? {};
      const side = ch.side ?? info.side ?? "right";
      return {
        id: (ch.id ?? d) as CharacterId,
        face: ch.eyes || ch.mouth ? { eyes: ch.eyes, mouth: ch.mouth } : undefined,
        style: ch.nudge && (ch.nudge.x || ch.nudge.y) ? ({ transform: `translate(${ch.nudge.x}px, ${ch.nudge.y}px)` } as CSSProperties) : undefined,
        /** Put on the grid: swaps the columns when the character changed sides. */
        swap: ch.side && ch.side !== (info.side ?? "right") ? "[direction:rtl] [&>*]:[direction:ltr]" : "",
        side,
      };
    },
    alignStyle: conf.align ? ({ textAlign: conf.align } as CSSProperties) : undefined,
  };
}

/** A section's outer band: background, pattern, the tail, the stickers, and the editor's outline. */
export function Band({
  as: As = "section",
  tone,
  pattern,
  className = "",
  tail,
  children,
  ...rest
}: {
  as?: "section" | "header" | "div";
  tone: Tone;
  pattern?: string;
  className?: string;
  tail?: { side?: "left" | "right"; flip?: boolean };
  children: ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "children">) {
  const s = useSec();
  const t = s.tone(tone);
  const pat = s.conf.pattern === false ? "" : s.conf.pattern === true ? (pattern ?? TYPES[s.conf.type]?.pattern ?? "pat-stickers") : (pattern ?? "");
  const tailTone = (TAIL_TONES as readonly string[]).includes(t) ? (t as (typeof TAIL_TONES)[number]) : null;
  return (
    <As {...rest} data-mb-sec={s.conf.id} className={`band isolate on-${t} ${pat ? `pattern ${pat}` : ""} ${className}`}>
      <StickerLayer z="behind" />
      {children}
      <StickerLayer z="front" />
      {tail && tailTone ? <Tail tone={tailTone} side={tail.side} flip={tail.flip} /> : null}
    </As>
  );
}

/** A fixed part of the page (its own design): stickers go in front of it. */
export function FixedBand({ children }: { children: ReactNode }) {
  const s = useSec();
  return (
    <div data-mb-sec={s.conf.id} className="relative isolate">
      {children}
      <StickerLayer z="front" />
    </div>
  );
}

const SIZE: Record<NonNullable<TextStyle["size"]>, string> = {
  small: "0.9rem",
  normal: "1.0625rem",
  large: "clamp(1.15rem, 1.6vw, 1.35rem)",
  heading: "clamp(1.5rem, 2.6vw, 2rem)",
  big: "clamp(2rem, 4vw, 3rem)",
};
export const styleOf = (st?: TextStyle): CSSProperties | undefined =>
  st ? { fontSize: st.size ? SIZE[st.size] : undefined, fontWeight: st.weight, textAlign: st.align, color: st.color ? COLOR_HEX[st.color] : undefined } : undefined;

/**
 * Words the editor can change: click and type. With copyKey the words belong to Site text
 * (one place for them); without, they are saved with the page.
 */
/** The words a Txt shows (for sizing that depends on them). */
export function useTxtValue(slot: string, def: string, copyKey?: string) {
  const s = useSec();
  const e = useEdit();
  return (copyKey && e.copy[copyKey] !== undefined ? e.copy[copyKey] : undefined) ?? s.conf.text?.[slot] ?? def;
}

export function Txt({ slot, def, copyKey, as: As = "span", className = "", id, style }: { slot: string; def: string; copyKey?: string; as?: "span" | "p" | "h1" | "h2" | "h3" | "div"; className?: string; id?: string; style?: CSSProperties }) {
  const s = useSec();
  const e = useEdit();
  const value = useTxtValue(slot, def, copyKey);
  const css = { ...style, ...styleOf(s.conf.styles?.[slot]) };
  const ref = useRef<HTMLElement>(null);
  const editing = e.mode === "edit";
  const selected = editing && e.selected.section === s.conf.id && e.selected.slot === slot;
  // Keep the words in step with undo and redo without moving the caret while typing.
  useEffect(() => {
    const el = ref.current;
    if (el && editing && document.activeElement !== el && el.innerText !== value) el.innerText = value;
  }, [value, editing]);
  if (!editing) {
    return (
      <As id={id} className={className} style={css}>
        {value}
      </As>
    );
  }
  return (
    <As
      id={id}
      ref={ref as never}
      data-mb-slot={slot}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      className={`${className} mb-txt ${selected ? "mb-txt-on" : ""}`}
      style={css}
      onFocus={() => toEditor({ type: "select", section: s.conf.id, slot })}
      onKeyDown={(ev) => {
        if (ev.key === "Escape") (ev.target as HTMLElement).blur();
      }}
      onBlur={(ev) => {
        const v = (ev.currentTarget as HTMLElement).innerText.replace(/\n{3,}/g, "\n\n").trim();
        if (v !== value) toEditor({ type: "text", section: s.conf.id, slot, copyKey, value: v });
      }}
    >
      {value}
    </As>
  );
}

/** A button the editor can change: words, link, main or second style. */
export function Btn({ slot, def, className = "" }: { slot: string; def: Required<ButtonConf>; className?: string }) {
  const s = useSec();
  const e = useEdit();
  const b = { ...def, ...Object.fromEntries(Object.entries(s.conf.buttons?.[slot] ?? {}).filter(([, v]) => v)) } as Required<ButtonConf>;
  const cls = `btn ${b.style === "second" ? "btn-second" : "btn-main"} ${className}`;
  if (e.mode === "edit") {
    const on = e.selected.section === s.conf.id && e.selected.slot === `btn:${slot}`;
    return (
      <span role="button" tabIndex={0} data-mb-slot={`btn:${slot}`} className={`${cls} ${on ? "mb-txt-on" : ""}`} onClick={() => toEditor({ type: "select", section: s.conf.id, slot: `btn:${slot}` })}>
        {b.label}
      </span>
    );
  }
  if (!b.href) return null;
  return /^https?:/.test(b.href) ? (
    <a href={b.href} target="_blank" rel="noopener noreferrer" className={cls}>
      {b.label}
    </a>
  ) : (
    <Link href={b.href} className={cls}>
      {b.label}
    </Link>
  );
}

/** The section's character, with the editor's choice of character, face and nudge. */
export function SecCharacter({ d, className = "", tag, onToggle }: { d: CharacterId; className?: string; tag?: string; onToggle?: (on: boolean) => void }) {
  const c = useSec().char(d);
  return (
    <div className={className} style={c.style}>
      <Character id={c.id} face={c.face} tag={tag} onToggle={onToggle} />
    </div>
  );
}
