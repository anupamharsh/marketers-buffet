/*
 * Sticker library (sticker handoff). Shared by the site, the writing editor and the page editor.
 * A placement in a post is a "sticker" node with these attrs; it names the sticker by id.
 */
export type StickerRec = { id: string; name: string; words: string; src: string; w: number; h: number; tags?: string[] };
export type StickerMap = Record<string, StickerRec>;

export type StickerSide = "right" | "left" | "between" | "corner";
export type StickerMove = "pop" | "still" | "wobble";
export type StickerNodeAttrs = {
  sticker: string;
  side: StickerSide;
  /** Width in px on a computer (80 to 280) and on a phone */
  w: number;
  mw: number;
  tilt: number;
  show: "both" | "desktop" | "phone";
  move: StickerMove;
  href: string;
  /** YYYY-MM-DD, India time */
  from: string;
  until: string;
  /** Where it sits on phones, just after its paragraph */
  ms: "right" | "left" | "center";
};

export const STICKER_DEFAULTS: Omit<StickerNodeAttrs, "sticker"> = { side: "right", w: 220, mw: 150, tilt: 4, show: "both", move: "pop", href: "", from: "", until: "", ms: "right" };

/** A rule's place: after paragraph 1 to 20, after the first quote box, or at the end. */
export type RulePlace = `p:${number}` | "quote" | "end";
export type StickerRule = {
  id: string;
  sticker_id: string;
  kind: "blog" | "automations" | "ai-edge" | "templates";
  category: string | null;
  slugs: string[] | null;
  place: RulePlace;
  look: Partial<Omit<StickerNodeAttrs, "sticker" | "from" | "until">>;
  date_from: string | null;
  date_until: string | null;
};

export const STICKER_TYPES = ["image/png", "image/webp", "image/gif", "image/svg+xml"];
export const STICKER_MAX = 2 * 1024 * 1024;
export const STICKER_MIN_W = 600;
