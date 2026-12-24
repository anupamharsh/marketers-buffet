"use client";
import Image from "next/image";
import { useId, useState } from "react";

type Side = { src?: string; alt: string; label?: string };

function Pane({ side, after = false }: { side: Side; after?: boolean }) {
  if (side.src) return <Image src={side.src} alt={side.alt} fill sizes="(min-width: 768px) 680px, 100vw" className="object-cover" />;
  // Placeholder until the owner adds the real images.
  return (
    <div className={`absolute inset-0 grid place-items-center p-6 text-center ${after ? "bg-mint" : "bg-lilac"}`}>
      <span className="text-[0.95rem] font-bold">{side.alt}</span>
    </div>
  );
}

/**
 * Before/after slider. A native range input drives it, so it works with
 * keyboard (arrow keys) and screen readers. No animation.
 */
export function BeforeAfter({ before, after }: { before: Side; after: Side }) {
  const id = useId();
  const [pos, setPos] = useState(50);
  return (
    <figure>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] border-[3px] border-indigo bg-white">
        <Pane side={after} after />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <Pane side={before} />
        </div>
        <span aria-hidden className="absolute inset-y-0 w-1 bg-indigo" style={{ left: `calc(${pos}% - 2px)` }}>
          <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-indigo bg-yellow text-indigo">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6l-6 6l6 6M15 6l6 6l-6 6" />
            </svg>
          </span>
        </span>
        <span className="pill pill-sm absolute left-3 top-3 !bg-indigo !text-white">{before.label ?? "Before"}</span>
        <span className="pill pill-sm absolute right-3 top-3">{after.label ?? "After"}</span>
        <label htmlFor={id} className="sr-only">
          Drag to compare before and after
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <figcaption className="mt-2 text-[0.9rem] font-semibold">
        {before.alt} → {after.alt}
      </figcaption>
    </figure>
  );
}
