import { STICKER_PACKS, type StickerMood, type StickerPack } from "@/content/stickers";

/** Shop card and pack page colour (design 17): yellow, mint, lilac, shifting by one each row of three, so no two neighbours match. */
const TONES = ["yellow", "mint", "lilac"] as const;
export type PackTone = (typeof TONES)[number];
export function packTone(slug: string): PackTone {
  const i = Math.max(0, STICKER_PACKS.findIndex((p) => p.slug === slug));
  return TONES[((i % 3) + Math.floor(i / 3)) % 3];
}

export const MOODS: { id: "all" | StickerMood; label: string }[] = [
  { id: "all", label: "All packs" },
  { id: "jokes", label: "Picture jokes" },
  { id: "proud", label: "Proud" },
  { id: "sarcastic", label: "Sarcastic" },
];

export const getPack = (slug: string): StickerPack | undefined => STICKER_PACKS.find((p) => p.slug === slug);

/** "64.3 x 70 mm" */
export const mm = (w: number, h: number) => `${w} x ${h} mm`;

/** Tiles behind the four free stickers on the pack page (design 18). */
export const TILE_TONES = ["bg-mint", "bg-lilac", "bg-pink", "bg-paleyellow"];
