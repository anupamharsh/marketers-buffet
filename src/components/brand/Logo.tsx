/* eslint-disable @next/next/no-img-element */

/**
 * The talking cloche with two eyes (logo-guide.pdf).
 *  light: blue dome, yellow tray, indigo name. For any light background.
 *  dark:  yellow dome, white tray, white name. For blue and indigo.
 *  ink / white: one colour, for admin, invoices and print.
 * The eyes in the logo never move or change.
 */
type Variant = "light" | "dark" | "ink" | "white";

export function Logo({ variant = "light", className = "h-10 w-auto" }: { variant?: Variant; className?: string }) {
  return <img src={`/logo/line-${variant}.svg`} alt="Marketers Buffet" width={1721} height={328} className={className} />;
}

export function LogoIcon({ variant = "light", className = "h-10 w-auto", alt = "" }: { variant?: Variant; className?: string; alt?: string }) {
  return <img src={`/logo/icon-${variant}.svg`} alt={alt} width={376} height={328} className={className} />;
}

/** Two-line logo for small phone headers (design 01, phone). */
export function LogoTwoLine({ variant = "light", className = "h-12 w-auto" }: { variant?: Variant; className?: string }) {
  return <img src={`/logo/two-line-${variant}.svg`} alt="Marketers Buffet" className={className} />;
}
