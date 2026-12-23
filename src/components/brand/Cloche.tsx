import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & {
  /** Any CSS colour. Defaults to the current text colour. */
  color?: string;
  title?: string;
};

/**
 * The Marketers Buffet mark (brand guide, logo page): a serving cloche that is
 * also a speech bubble. A soft dome, a round knob, three typing dots and a
 * rounded tail. One shape, one colour. Never stretched, outlined or shadowed.
 *
 * The dots are real holes (evenodd), so the background shows through on any colour.
 */
export function Cloche({ color = "currentColor", title, ...svg }: Props) {
  return (
    <svg viewBox="40 80 320 290" fill="none" xmlns="http://www.w3.org/2000/svg" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} {...svg}>
      {title ? <title>{title}</title> : null}
      <g style={{ fill: color }} fillRule="evenodd">
        <path d="M180 118 A20 20 0 1 0 220 118 A20 20 0 1 0 180 118 Z" />
        <path d="M189 118 H211 V148 H189 Z" />
        {/* dome, with the three typing dots cut out */}
        <path d="M70 268 A130 130 0 0 1 330 268 Z M138 224 A15 15 0 1 0 168 224 A15 15 0 1 0 138 224 Z M185 224 A15 15 0 1 0 215 224 A15 15 0 1 0 185 224 Z M232 224 A15 15 0 1 0 262 224 A15 15 0 1 0 232 224 Z" />
        <path d="M68 256 H332 A22 22 0 0 1 332 300 H68 A22 22 0 0 1 68 256 Z" />
        <path d="M96 292 H160 L84 350 C73 358 61 352 65 339 Z" />
      </g>
    </svg>
  );
}

/** Full logo: mark + wordmark in Manrope Semibold, -2% tracking. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-[-0.02em] ${className}`}>
      <Cloche className="h-[1.45em] w-auto shrink-0" />
      <span className="whitespace-nowrap">Marketers Buffet</span>
    </span>
  );
}
