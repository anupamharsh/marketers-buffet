/** Buff's head (the logo) with swappable eyes: "look" resting, "star" when there is something to ask about (design 04). */
export function BuffHead({ eyes = "look", className = "" }: { eyes?: "look" | "star" | "happy"; className?: string }) {
  return (
    <svg viewBox="12 38 376 328" className={className} aria-hidden>
      <image href="/characters/buff-head.svg" x="12" y="38" width="376" height="328" />
      <image href={`/characters/faces/eyes-${eyes}.svg`} x="120" y="134" width="160" height="100" />
    </svg>
  );
}
