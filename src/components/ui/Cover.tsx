import Image from "next/image";
import type { Cover as CoverT } from "@/content/types";

export type Pattern = "dots" | "grid" | "contours";

/**
 * Card and page cover: flat indigo with one faint pattern (brand guide: "only one
 * pattern on any page"). Pass `pattern` to force the same pattern for a whole page;
 * otherwise the content's own shape is used ("grid" for template cards, dot field for the rest).
 * Real photos or screenshots (set in the content) replace the pattern.
 */
export function Cover({
  cover,
  className = "",
  sizes = "(min-width: 1024px) 33vw, 100vw",
  priority = false,
  pattern,
}: {
  cover: CoverT;
  className?: string;
  sizes?: string;
  priority?: boolean;
  pattern?: Pattern;
}) {
  if (cover.image) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <Image src={cover.image.src} alt={cover.image.alt} fill sizes={sizes} className="object-cover" priority={priority} />
      </div>
    );
  }
  const shape: Pattern = pattern ?? (cover.shape === "grid" ? "grid" : cover.shape === "contours" ? "contours" : "dots");
  return <div aria-hidden className={`pat pat-indigo ${className}`} data-shape={shape} />;
}
