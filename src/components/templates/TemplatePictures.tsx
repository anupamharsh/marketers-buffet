"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import type { Pic } from "@/content/types";
import { CardArt } from "@/components/ui/CardArt";
import { Icon } from "@/components/ui/Icon";

/** The pages from inside a template: small pictures that open full size (arrows and Esc work). */
export function TemplatePictures({ slug, pics }: { slug: string; pics: Pic[] }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % pics.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + pics.length) % pics.length));
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", on);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", on);
    };
  }, [open, pics.length]);
  if (!pics.length) return null;
  const cur = open === null ? null : pics[open];
  return (
    <>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Pages from inside">
        {pics.map((p, i) => (
          <li key={p.src}>
            <button type="button" onClick={() => setOpen(i)} className="group relative block w-full overflow-hidden rounded-[16px] border border-indigo/14" aria-label={`Open full size: ${p.alt}`}>
              <span className="relative block aspect-[4/5]">
                <CardArt kind="templates" seed={`${slug}-${i}`} image={p} sizes="(min-width: 640px) 200px, 50vw" className="absolute inset-0" />
              </span>
              <span className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-white/90 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Icon name="eye" size={16} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {cur ? (
        <div role="dialog" aria-modal="true" aria-label={cur.alt} className="fixed inset-0 z-[160] grid place-items-center bg-indigo/85 p-4" onMouseDown={(e) => e.target === e.currentTarget && setOpen(null)}>
          <img src={cur.src} alt={cur.alt} className="max-h-[86vh] max-w-full rounded-[12px] bg-white object-contain" />
          <p className="mt-3 text-center text-[0.95rem] font-semibold text-white">
            {cur.alt} · {open! + 1} of {pics.length}
          </p>
          <button type="button" autoFocus onClick={() => setOpen(null)} className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white" aria-label="Close">
            <Icon name="x" size={18} />
          </button>
          {pics.length > 1 ? (
            <>
              <button type="button" onClick={() => setOpen((open! - 1 + pics.length) % pics.length)} className="absolute left-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white" aria-label="Previous page">
                <Icon name="arrow-right" size={18} className="rotate-180" />
              </button>
              <button type="button" onClick={() => setOpen((open! + 1) % pics.length)} className="absolute right-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white" aria-label="Next page">
                <Icon name="arrow-right" size={18} />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
