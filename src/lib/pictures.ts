/**
 * Picture slots (round 2 handoff, "Pictures"): the size written beside each upload box,
 * the shape the crop keeps, and where it shows. Shared by the dashboard and the site.
 */
export type SlotId = "card" | "top" | "templateCover" | "templatePreview" | "share" | "inline" | "mcCover" | "guest" | "ebookCover" | "ebookSample";

export type Slot = { label: string; w: number; h: number; ratio: number | null; shape: string; used: string };

export const SLOTS: Record<SlotId, Slot> = {
  card: { label: "Card picture", w: 1200, h: 900, ratio: 4 / 3, shape: "4:3", used: "Cards on the homepage and list pages" },
  top: { label: "Top picture", w: 1600, h: 900, ratio: 16 / 9, shape: "16:9", used: "Top of the page (optional)" },
  templateCover: { label: "Template cover", w: 1200, h: 1500, ratio: 4 / 5, shape: "4:5", used: "Template cards and page" },
  templatePreview: { label: "Template preview", w: 1600, h: 2000, ratio: 4 / 5, shape: "4:5", used: "Pictures on the template page, 3 to 6" },
  share: { label: "Share picture", w: 1200, h: 630, ratio: 1200 / 630, shape: "1.91:1", used: "WhatsApp, LinkedIn and X previews" },
  mcCover: { label: "Masterclass cover", w: 1600, h: 900, ratio: 16 / 9, shape: "16:9", used: "Masterclass cards and page" },
  guest: { label: "Guest or author photo", w: 800, h: 800, ratio: 1, shape: "1:1", used: "Masterclass page" },
  ebookCover: { label: "E-book cover", w: 1200, h: 1800, ratio: 2 / 3, shape: "2:3", used: "E-book cards and page" },
  ebookSample: { label: "Sample page", w: 1600, h: 2000, ratio: 4 / 5, shape: "4:5", used: "Sample pages on the e-book page, 2 or 3" },
  inline: { label: "Picture in the text", w: 1520, h: 0, ratio: null, shape: "any shape", used: "Inside the page, 1520 px wide or more" },
};

export const slotSize = (s: Slot) => (s.h ? `${s.w} × ${s.h} px, ${s.shape}` : `${s.w} px wide or more`);

/** Too small for the slot? (A little under is fine.) */
export const tooSmall = (s: Slot, w?: number | null, h?: number | null) => Boolean(w && (w < s.w * 0.95 || (s.h && h && h < s.h * 0.95)));

export const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];
export const MAX_PICTURE = 8 * 1024 * 1024;
