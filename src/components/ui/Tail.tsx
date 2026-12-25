/**
 * The small speech tail that joins one section to the next (handoff: Shapes).
 * Round 2 removed the lines between sections, so the tail is just the section's
 * colour, with no outline.
 */
const FILL = {
  yellow: "#FFC72C",
  lilac: "#D9C8FF",
  mint: "#9FE8C0",
  blue: "#2B4BEA",
  pink: "#FF9AD5",
  offwhite: "#F7F5F0",
  indigo: "#1A0B4B",
} as const;

export function Tail({ tone, side = "left", flip = false }: { tone: keyof typeof FILL; side?: "left" | "right"; flip?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 72 46"
      className="tail"
      style={{ [side]: "clamp(56px, 12vw, 120px)", bottom: 1, transform: `translateY(100%)${flip ? " scaleX(-1)" : ""}` } as React.CSSProperties}
    >
      <path d="M4 -2 C 10 18, 6 34, 2 44 C 26 40, 48 26, 66 -2 Z" fill={FILL[tone]} />
    </svg>
  );
}
