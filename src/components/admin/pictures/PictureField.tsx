"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import type { Pic } from "@/content/types";
import { SLOTS, slotSize, tooSmall, type SlotId } from "@/lib/pictures";
import { PictureDialog } from "./PictureDialog";

/**
 * One picture slot in the editor's settings: the size it needs written beside it,
 * a preview, and warnings for a missing alt text or a picture that is too small.
 */
export function PictureField({ slot: slotId, value, onChange, title, hint }: { slot: SlotId; value?: Pic | null; onChange: (p: Pic | undefined) => void; title?: string; hint?: string }) {
  const slot = SLOTS[slotId];
  const [open, setOpen] = useState(false);
  const ratio = slot.ratio ?? 4 / 3;
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-extrabold">{slot.label}</span>
        <span className="text-xs font-semibold text-indigo/65">{slotSize(slot)}</span>
      </div>
      <button type="button" onClick={() => setOpen(true)} className="group relative block w-full overflow-hidden rounded-[12px] border border-indigo/14 bg-white text-left" style={{ aspectRatio: String(ratio) }}>
        {value?.src ? (
          <img src={value.src} alt={value.alt} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: value.focus ? `${value.focus.x}% ${value.focus.y}%` : undefined }} />
        ) : (
          <span className="absolute inset-0 grid place-items-center p-3 text-center text-sm font-semibold text-indigo/65">
            {hint ?? "No picture yet."}
            <br />
            Click to add one.
          </span>
        )}
      </button>
      {value?.src ? (
        <>
          <p className={`text-xs ${value.alt ? "text-indigo/65" : "font-bold text-[#b3320b]"}`}>{value.alt ? `Alt text: ${value.alt}` : "Alt text missing"}</p>
          {tooSmall(slot, value.w, value.h) ? <p className="text-xs font-bold text-[#b3320b]">Smaller than {slotSize(slot)}: it may look blurry.</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !px-3 text-sm" onClick={() => setOpen(true)}>
              Change
            </button>
            <button type="button" className="adm-btn adm-btn-quiet !min-h-9 !px-3 text-sm" onClick={() => onChange(undefined)}>
              Remove
            </button>
          </div>
        </>
      ) : null}
      <PictureDialog open={open} slot={slotId} value={value} title={title} onClose={() => setOpen(false)} onSave={({ src, alt, w, h, focus }) => onChange({ src, alt, w, h, ...(focus ? { focus } : {}) })} />
    </div>
  );
}
