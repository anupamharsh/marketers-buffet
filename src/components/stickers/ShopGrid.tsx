"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import { STICKER_PACKS } from "@/content/stickers";
import { track } from "@/lib/analytics";
import { MOODS, packTone } from "./data";

/** Sticker shop grid (design 17): mood filters, then a card per pack with its four free stickers. */
export function ShopGrid() {
  const [mood, setMood] = useState<(typeof MOODS)[number]["id"]>("all");
  const shown = STICKER_PACKS.filter((p) => mood === "all" || p.mood === mood);
  return (
    <>
      <div role="group" aria-label="Filter packs by mood" className="flex flex-wrap gap-2">
        {MOODS.map((m) => (
          <button
            key={m.id}
            type="button"
            className="pill"
            aria-pressed={mood === m.id}
            onClick={() => {
              setMood(m.id);
              track({ event: "sticker_filter", filter: m.id });
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
      <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
        {shown.map((p) => (
          <li key={p.slug}>
            <article className="card relative flex h-full flex-col">
              <div className={`on-${packTone(p.slug)} grid grid-cols-2 gap-2 border-b-4 border-indigo p-4 sm:p-5`}>
                {p.free.map((s) => (
                  <img key={s.id} src={s.src} alt={s.name} width={160} height={160} loading="lazy" className="aspect-square w-full" />
                ))}
              </div>
              <div className="on-offwhite flex flex-1 flex-col p-5 sm:p-6">
                <h2 className="h4 text-[1.35rem]">
                  <Link href={`/stickers/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">
                    {p.name}
                  </Link>
                </h2>
                <p className="mt-1 text-[0.95rem]">{p.line}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <span className="h4">₹{p.price}</span>
                  <span className="btn btn-main btn-sm pointer-events-none" aria-hidden>
                    See the pack
                  </span>
                </div>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </>
  );
}
