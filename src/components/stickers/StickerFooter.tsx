"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { STICKER_PACKS, type FreeSticker } from "@/content/stickers";
import { track } from "@/lib/analytics";
import { Heading } from "@/components/ui/SectionHeader";
import { Band, Txt } from "@/components/page/Section";

/*
 * Homepage footer sticker wall (HANDOFF.md "How the homepage footer works", designs 01 and 06):
 * 1. Opens on a mix of 14 free stickers (one per pack). Shuffle shows another mix.
 * 2. A pack button shows its four free stickers and a card: "10 more in this pack. Get it for ₹39".
 * 3. Tapping a sticker sticks it on the big name; the wall copy fades to 35%.
 * 4. Tapping it again (in the wall or on the name) peels it off.
 * 5. Up to 12 at once; the 13th removes the oldest. Five are stuck on load.
 * Sticker images use native lazy loading, so they only download when the footer comes near.
 */

type Sticker = FreeSticker & { pack: string };
const ALL: Sticker[] = STICKER_PACKS.flatMap((p) => p.free.map((s) => ({ ...s, pack: p.slug })));
const BY_ID = new Map(ALL.map((s) => [s.id, s]));

// Design 01: the opening mix, and the five already on the name.
const FIRST_MIX = [13, 57, 103, 146, 191, 43, 87, 132, 176, 31, 72, 115, 160, 15];
const FIRST_STUCK = [113, 146, 176, 186, 171];
const MAX_STUCK = 12;

/* Spots around the name, in the order they fill. "top" and "bottom" sit in the bands
   above and below the letters; "mid" sits on the letters. The first five match design 01. */
const SLOTS: { x: number; y: "top" | "mid" | "bottom"; r: number }[] = [
  { x: 8, y: "top", r: -6 },
  { x: 47, y: "top", r: 4 },
  { x: 88, y: "top", r: 7 },
  { x: 26, y: "bottom", r: -5 },
  { x: 68, y: "bottom", r: -7 },
  { x: 28, y: "top", r: 6 },
  { x: 68, y: "top", r: -4 },
  { x: 6, y: "bottom", r: 5 },
  { x: 90, y: "bottom", r: -8 },
  { x: 47, y: "bottom", r: 3 },
  { x: 36, y: "mid", r: -3 },
  { x: 61, y: "mid", r: 6 },
];
const slotTop = { top: "calc(var(--band) * 0.5)", mid: "50%", bottom: "calc(100% - var(--band) * 0.5)" };

type Stuck = { id: number; slot: number };
const firstStuck: Stuck[] = FIRST_STUCK.map((id, slot) => ({ id, slot }));

function shuffled() {
  const pick = STICKER_PACKS.map((p) => p.free[Math.floor(Math.random() * p.free.length)].id);
  for (let i = pick.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pick[i], pick[j]] = [pick[j], pick[i]];
  }
  return pick;
}

export function StickerFooter({ title, text }: { title: string; text: string }) {
  const [view, setView] = useState<string>("mix");
  const [mix, setMix] = useState<number[]>(FIRST_MIX);
  const [stuck, setStuck] = useState<Stuck[]>(firstStuck);
  const [said, setSaid] = useState("");
  const isStuck = useMemo(() => new Set(stuck.map((s) => s.id)), [stuck]);
  const pack = STICKER_PACKS.find((p) => p.slug === view);
  const wall: Sticker[] = view === "all" ? ALL : pack ? pack.free.map((s) => ({ ...s, pack: pack.slug })) : mix.map((id) => BY_ID.get(id)!).filter(Boolean);

  function toggle(s: Sticker) {
    if (isStuck.has(s.id)) {
      setStuck((now) => now.filter((x) => x.id !== s.id));
      setSaid(`Peeled off: ${s.name}`);
      track({ event: "sticker_tap", pack: s.pack, sticker: s.name, action: "peel" });
      return;
    }
    setStuck((now) => {
      const keep = now.length >= MAX_STUCK ? now.slice(1) : now;
      const used = new Set(keep.map((x) => x.slot));
      const slot = SLOTS.findIndex((_, i) => !used.has(i));
      return [...keep, { id: s.id, slot }];
    });
    setSaid(`Stuck on the footer: ${s.name}`);
    track({ event: "sticker_tap", pack: s.pack, sticker: s.name, action: "stick" });
  }

  const filters = [{ id: "mix", label: view === "mix" ? "Shuffle" : "Mix" }, ...STICKER_PACKS.map((p) => ({ id: p.slug, label: p.name })), { id: "all", label: "All free ones" }];

  return (
    <Band tone="darkpurple" pattern="pat-stickers" aria-labelledby="footer-title">
      <div className="shell pt-14 md:pt-20">
        <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <Heading id="footer-title" name={<Txt slot="name" def="Stickers" />} tagline={<Txt slot="tagline" copyKey="home.footer.title" def={title} />} />
          <Txt as="p" slot="text" copyKey="home.footer.text" def={text} className="max-w-[340px] text-[0.95rem]" />
        </div>

        <div role="group" aria-label="Choose stickers" className="mt-8 flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={view === f.id}
              onClick={() => {
                if (f.id === "mix" && view === "mix") setMix(shuffled());
                setView(f.id);
                track({ event: "sticker_filter", filter: f.id });
              }}
              className={`pill !min-h-10 !px-4 text-[0.95rem] ${view === f.id ? "!bg-yellow !text-indigo" : "!bg-indigo !text-white"}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <ul className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-5 sm:gap-4 lg:grid-cols-7" aria-label="Free stickers. Tap one to stick it on the footer.">
          {wall.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => toggle(s)}
                aria-pressed={isStuck.has(s.id)}
                aria-label={`${s.name}. ${isStuck.has(s.id) ? "Tap to peel it off the footer" : "Tap to stick it on the footer"}`}
                className="block aspect-square w-full rounded-[18px] p-1 transition-transform duration-150 hover:-translate-y-1 motion-reduce:hover:translate-y-0"
              >
                <img src={s.src} alt="" width={140} height={140} loading="lazy" className={`h-full w-full object-contain transition-opacity duration-200 ${isStuck.has(s.id) ? "opacity-35" : ""}`} />
              </button>
            </li>
          ))}
          {pack ? (
            <li className="col-span-full sm:col-span-5 lg:col-span-3">
              <div className="on-yellow soft flex h-full flex-col justify-center gap-4 p-6">
                <p className="h4">
                  {pack.hidden.length} more in the {pack.name} pack
                </p>
                <div>
                  <Link href={`/stickers/${pack.slug}`} className="btn btn-main">
                    Get it for ₹{pack.price}
                  </Link>
                </div>
              </div>
            </li>
          ) : null}
        </ul>

        <div className="mt-8">
          <Link href="/stickers" className="btn btn-main">
            See all {STICKER_PACKS.length} packs
          </Link>
        </div>
      </div>

      {/* The big name, with the stuck stickers around and on it */}
      <div className="shell relative" style={{ "--band": "clamp(84px, 11vw, 150px)", "--s": "clamp(64px, 9vw, 124px)", paddingBlock: "var(--band)" } as CSSProperties}>
        <p aria-hidden className="select-none text-center font-extrabold leading-[0.95] tracking-[-0.045em] text-yellow" style={{ fontSize: "clamp(2.4rem, 11.6vw, 10.5rem)" }}>
          Marketers Buffet
        </p>
        <ul aria-label="Stickers on the footer">
          {stuck.map(({ id, slot }) => {
            const s = BY_ID.get(id);
            const at = SLOTS[slot];
            if (!s || !at) return null;
            return (
              <li key={id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `clamp(calc(var(--s) * 0.55), ${at.x}%, calc(100% - var(--s) * 0.55))`, top: slotTop[at.y] }}>
                <button type="button" onClick={() => toggle(s)} aria-label={`Peel off ${s.name}`} className="block w-[var(--s)]" style={{ transform: `rotate(${at.r}deg)` }}>
                  <img src={s.src} alt="" width={124} height={124} loading="lazy" className="aspect-square h-auto w-full object-contain" />
                </button>
              </li>
            );
          })}
        </ul>
        <span aria-live="polite" className="sr-only">
          {said}
        </span>
      </div>
    </Band>
  );
}
