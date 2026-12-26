"use client";
/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { StickerNodeAttrs, StickerRec } from "@/content/sticker-lib";

/*
 * A sticker in a post (sticker handoff "On the site"). It loads only near the screen and
 * keeps its space, so the text never jumps. "Pops in" grows from 80% to 100% once;
 * "wobbles" turns 3° each way on hover; with reduced motion nothing moves. Screen readers
 * hear its words once, after the paragraph; Google snippets skip it (data-nosnippet).
 */

// Views and taps are counted in small batches.
const seen = new Set<string>();
let queue: { v: string[]; t: string[]; page?: string; pos?: Record<string, number> } = { v: [], t: [] };
let timer: ReturnType<typeof setTimeout> | null = null;
export function count(kind: "v" | "t", id: string, pos?: number) {
  if (kind === "v") {
    if (seen.has(id)) return;
    seen.add(id);
    // Where it sits in the post (0 top, 1 bottom), for "readers who scroll past it".
    if (pos !== undefined) {
      queue.page = window.location.pathname;
      queue.pos = { ...(queue.pos ?? {}), [id]: Math.round(pos * 100) / 100 };
    }
  }
  queue[kind].push(id);
  if (timer) return;
  timer = setTimeout(() => {
    const body = JSON.stringify(queue);
    queue = { v: [], t: [] };
    timer = null;
    if (!navigator.sendBeacon?.("/api/stickers/seen", new Blob([body], { type: "application/json" }))) fetch("/api/stickers/seen", { method: "POST", body, keepalive: true }).catch(() => {});
  }, 2500);
}

const optimise = (src: string) => !/\.(svg|gif)($|\?)/i.test(src) && (src.startsWith("/") || /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src));

export function StickerFig({ a, s, quiet = false }: { a: StickerNodeAttrs; s: StickerRec; quiet?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(quiet);
  useEffect(() => {
    const el = ref.current;
    if (quiet) return;
    if (!el || typeof IntersectionObserver === "undefined") return setInView(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setInView(true);
        const body = document.getElementById("article-body");
        const pos = body ? (el.getBoundingClientRect().top - body.getBoundingClientRect().top) / Math.max(1, body.getBoundingClientRect().height) : undefined;
        count("v", s.id, pos !== undefined ? Math.min(1, Math.max(0, pos)) : undefined);
        io.disconnect();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [s.id, quiet]);
  const ratio = s.w && s.h ? s.w / s.h : 1;
  const style = { "--w": `${a.w}px`, "--mw": `${a.mw}px`, "--tilt": `${a.tilt}deg`, aspectRatio: String(ratio) } as CSSProperties;
  const img = optimise(s.src) ? (
    <Image src={s.src} alt="" width={Math.round(a.w * 2)} height={Math.round((a.w * 2) / ratio)} sizes={`${a.w}px`} loading="lazy" className="h-full w-full object-contain" />
  ) : (
    <img src={s.src} alt="" loading="lazy" className="h-full w-full object-contain" />
  );
  const cls = `dstk dstk-${a.side} dstk-m-${a.ms} dstk-show-${a.show} dstk-${a.move} ${a.move === "pop" && inView ? "dstk-in" : ""}`;
  const inner = (
    <span className="dstk-pic block" style={style}>
      {img}
    </span>
  );
  return (
    <figure ref={ref as never} data-nosnippet className={cls}>
      {a.href ? (
        /^https?:/.test(a.href) ? (
          <a href={a.href} target="_blank" rel="noopener noreferrer" aria-label={`${s.words} Opens ${a.href}`} onClick={() => count("t", s.id)}>
            {inner}
          </a>
        ) : (
          <Link href={a.href} aria-label={`${s.words} Opens ${a.href}`} onClick={() => count("t", s.id)}>
            {inner}
          </Link>
        )
      ) : (
        <>
          {inner}
          <figcaption className="sr-only">{s.words}</figcaption>
        </>
      )}
    </figure>
  );
}
