"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useContext, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { StickerMapCtx } from "./Section";
import { count } from "@/components/article/StickerFig";
import type { StickerPlace } from "@/content/page-layout";
import { useSec } from "./Section";
import { toEditor, useEdit } from "./store";

/*
 * Stickers placed on a section (round 2 "Stickers anywhere"). Each one is fixed to its
 * section in %, with its own phone position and size. Still and wobbling stickers let
 * taps pass through, so they never block a button; only "peel" and "link" take taps.
 */

const phone = () => typeof window !== "undefined" && window.innerWidth < 768;

function One({ s: raw, editing, selected, sectionId }: { s: StickerPlace; editing: boolean; selected: boolean; sectionId: string }) {
  const map = useContext(StickerMapCtx);
  const rec = raw.sticker ? map[raw.sticker] : null;
  // Library stickers use their current file and words (Replace file works everywhere).
  const s = rec ? { ...raw, src: rec.src, alt: rec.words, ratio: rec.w / rec.h } : raw;
  const [peeled, setPeeled] = useState(false);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current;
    if (editing || !raw.sticker || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (count("v", raw.sticker!), io.disconnect()), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [editing, raw.sticker]);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ px: number; py: number; x: number; y: number; w: number; h: number } | null>(null);
  if (peeled || (raw.sticker && !rec)) return null;
  const pos = drag ?? null;
  const style = {
    "--x": `${pos && !phone() ? pos.x : s.x}%`,
    "--y": `${pos && !phone() ? pos.y : s.y}%`,
    "--mx": `${pos && phone() ? pos.x : s.mx}%`,
    "--my": `${pos && phone() ? pos.y : s.my}%`,
    "--w": `${s.w}px`,
    "--mw": `${s.mw}px`,
    "--tilt": `${s.tilt}deg`,
  } as CSSProperties;
  const img = <img src={s.src} alt={s.act === "link" || s.act === "peel" ? s.alt : ""} aria-hidden={s.act === "still" || s.act === "wobble" ? true : undefined} draggable={false} loading="lazy" style={{ aspectRatio: String(s.ratio) }} className="block h-auto w-full" />;
  const cls = `stk stk-${s.show} stk-${s.act} ${editing ? "stk-edit" : ""} ${selected ? "stk-on" : ""}`;

  if (editing) {
    const down = (e: RPointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const band = (e.currentTarget as HTMLElement).closest("[data-mb-sec]") as HTMLElement;
      const r = band.getBoundingClientRect();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      start.current = { px: e.clientX, py: e.clientY, x: phone() ? s.mx : s.x, y: phone() ? s.my : s.y, w: r.width, h: r.height };
      toEditor({ type: "select", section: sectionId, sticker: s.id });
    };
    const move = (e: RPointerEvent) => {
      const st = start.current;
      if (!st) return;
      setDrag({ x: Math.round((st.x + ((e.clientX - st.px) / st.w) * 100) * 10) / 10, y: Math.round((st.y + ((e.clientY - st.py) / st.h) * 100) * 10) / 10 });
    };
    const up = () => {
      if (start.current && drag) toEditor({ type: "sticker-move", section: sectionId, id: s.id, x: drag.x, y: drag.y, phone: phone() });
      start.current = null;
      setDrag(null);
    };
    return (
      <div data-mb-sticker={s.id} className={cls} style={style} onPointerDown={down} onPointerMove={move} onPointerUp={up} title={s.alt}>
        {img}
      </div>
    );
  }
  if (s.act === "link" && s.href) {
    const ext = /^https?:/.test(s.href);
    return ext ? (
      <a ref={box as never} href={s.href} target="_blank" rel="noopener noreferrer" className={cls} style={style} aria-label={s.alt} onClick={() => raw.sticker && count("t", raw.sticker)}>
        {img}
      </a>
    ) : (
      <Link ref={box as never} href={s.href} className={cls} style={style} aria-label={s.alt} onClick={() => raw.sticker && count("t", raw.sticker)}>
        {img}
      </Link>
    );
  }
  if (s.act === "peel") {
    return (
      <button ref={box as never} type="button" className={cls} style={style} aria-label={`${s.alt}. Tap to peel it off`} onClick={() => setPeeled(true)}>
        {img}
      </button>
    );
  }
  return (
    <div ref={box as never} aria-hidden className={cls} style={style}>
      {img}
    </div>
  );
}

export function StickerLayer({ z }: { z: "front" | "behind" }) {
  const { conf, now } = useSec();
  const e = useEdit();
  const editing = e.mode === "edit";
  const list = (conf.stickers ?? []).filter((s) => (s.z ?? "front") === z && (editing || ((!s.from || !now || s.from <= now) && (!s.until || !now || s.until >= now))));
  if (!list.length) return null;
  return (
    <div className={`stk-layer ${z === "behind" ? "z-[-1]" : "z-[5]"}`}>
      {list.map((s) => (
        <One key={s.id} s={s} editing={editing} selected={editing && e.selected.sticker === s.id} sectionId={conf.id} />
      ))}
    </div>
  );
}
