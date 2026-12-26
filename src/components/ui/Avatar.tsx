/* eslint-disable @next/next/no-img-element */
import { faceOf, type Face } from "@/lib/avatars";

/** A profile picture in a circle, with an optional mint ring. */
export function Avatar({ id, face, size = 40, ring = false, className = "" }: { id: string; face: Face; size?: number; ring?: boolean; className?: string }) {
  const f = faceOf(id, face);
  return (
    <span className={`inline-block shrink-0 overflow-hidden rounded-full ${ring ? "ring-[3px] ring-mint" : ""} ${className}`} style={{ width: size, height: size, background: f.bg }}>
      <img src={f.src} alt="" width={size} height={size} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
    </span>
  );
}
