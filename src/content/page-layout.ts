import type { CharacterId } from "@/components/brand/Character";

/*
 * Page editor (round 2, step 8). Each editable page is a list of sections. A section has
 * a type (a built-in homepage section, a page header, a fixed part of the page, or one of
 * the ready sections) and optional changes: background, pattern, character, words, text
 * styles, buttons and stickers. Anything not changed uses the page's own design.
 * Only the site's colours, Manrope and the set text sizes can be chosen.
 */

export const CHARACTER_IDS: CharacterId[] = ["buff", "nib", "cog", "cog-sitting", "zed", "copycat", "miss-deck", "kabu", "tring", "boo"];
export const EYES = ["look", "happy", "wide", "heart", "star", "side", "money", "dizzy", "bored", "angry", "cross", "sleep"];
export const MOUTHS = ["smile", "laugh", "teeth", "smirk", "oh", "tongue", "wobble", "fang", "gum", "flat", "lips", "sad"];

export type PageKey = "home" | "blog" | "automations" | "ai-edge" | "templates" | "masterclasses" | "book-a-call" | "newsletter" | "about" | "stickers";

export const TONES = ["yellow", "pink", "lilac", "mint", "blue", "indigo", "darkpurple", "offwhite", "white"] as const;
export type Tone = (typeof TONES)[number];
export const TONE_HEX: Record<Tone, string> = { yellow: "#FFC72C", pink: "#FF9AD5", lilac: "#D9C8FF", mint: "#9FE8C0", blue: "#2B4BEA", indigo: "#1A0B4B", darkpurple: "#3A2A73", offwhite: "#F7F5F0", white: "#FFFFFF" };

export const TEXT_SIZES = ["small", "normal", "large", "heading", "big"] as const;
export const TEXT_COLORS = ["indigo", "white", "blue", "pink", "yellow", "lilac", "mint", "orange"] as const;
export const COLOR_HEX: Record<(typeof TEXT_COLORS)[number], string> = { indigo: "#1A0B4B", white: "#FFFFFF", blue: "#2B4BEA", pink: "#FF9AD5", yellow: "#FFC72C", lilac: "#D9C8FF", mint: "#9FE8C0", orange: "#FF6A3D" };
export type TextStyle = { size?: (typeof TEXT_SIZES)[number]; weight?: 500 | 700 | 800; align?: "left" | "center" | "right"; color?: (typeof TEXT_COLORS)[number] };
export type ButtonConf = { label?: string; href?: string; style?: "main" | "second" };

export type StickerPlace = {
  id: string;
  /** A sticker from the library (by id, so Replace file changes it here too) */
  sticker?: string;
  /** Sticker picture and words for screen readers (from the drawer) */
  src: string;
  alt: string;
  /** Natural shape, so the height follows the width */
  ratio: number;
  /** Position inside the section, in % (desktop) and separately on phones */
  x: number;
  y: number;
  mx: number;
  my: number;
  /** Width in px: 60 to 280 */
  w: number;
  mw: number;
  tilt: number;
  z: "front" | "behind";
  act: "still" | "wobble" | "peel" | "link";
  href?: string;
  show: "both" | "desktop" | "phone";
  /** YYYY-MM-DD, India time */
  from?: string;
  until?: string;
  /** Picked from the paid part of a pack (warned in the editor) */
  paid?: boolean;
};

export type SectionConf = {
  id: string;
  type: string;
  hidden?: boolean;
  tone?: Tone;
  pattern?: boolean;
  character?: { id?: CharacterId; eyes?: string; mouth?: string; side?: "left" | "right"; nudge?: { x: number; y: number } };
  align?: "left" | "center" | "right";
  text?: Record<string, string>;
  styles?: Record<string, TextStyle>;
  buttons?: Record<string, ButtonConf>;
  stickers?: StickerPlace[];
};

export type PageLayout = { sections: SectionConf[] };

export type NavItem = { label: string; href: string; hidden?: boolean };
export type SiteLayout = { nav: NavItem[]; footer: { title: string; links: NavItem[] }[] };

/** What the editor can do with each section type. */
export type TypeInfo = {
  label: string;
  /** Part of the page's own content: can move, can't be deleted or hidden */
  fixed?: boolean;
  tone?: Tone;
  pattern?: string;
  character?: CharacterId;
  side?: "left" | "right";
  /** Picked from "Add a section" */
  ready?: boolean;
  /** Background can be changed */
  canTone?: boolean;
};

export const TYPES: Record<string, TypeInfo> = {
  "home.banner": { label: "Banner", tone: "yellow", pattern: "pat-rays", canTone: true },
  "home.blog": { label: "Blog", tone: "lilac", pattern: "pat-blog", character: "nib", side: "right", canTone: true },
  "home.automations": { label: "Automations", tone: "mint", pattern: "pat-automations", character: "cog-sitting", side: "right", canTone: true },
  "home.ai": { label: "AI in Marketing", tone: "blue", pattern: "pat-ai", character: "zed", side: "left", canTone: true },
  "home.templates": { label: "Templates", tone: "pink", pattern: "pat-templates", character: "copycat", side: "right", canTone: true },
  "home.masterclasses": { label: "Masterclasses", tone: "yellow", pattern: "pat-masterclasses", character: "miss-deck", side: "right", canTone: true },
  "home.newsletter": { label: "Newsletter", tone: "lilac", pattern: "pat-newsletter", character: "kabu", side: "right", canTone: true },
  "home.call": { label: "Book a Call", tone: "mint", pattern: "pat-call", character: "tring", side: "left", canTone: true },
  "home.about": { label: "About", tone: "offwhite", canTone: true },
  "home.stickers": { label: "Stickers", tone: "darkpurple", pattern: "pat-stickers", canTone: true },
  header: { label: "Page header", canTone: true, side: "right" },
  fixed: { label: "Page content", fixed: true },
  "ready.text": { label: "Text and button", ready: true, tone: "offwhite", pattern: "pat-stickers", canTone: true },
  "ready.split": { label: "Text beside a character", ready: true, tone: "lilac", pattern: "pat-stickers", character: "buff", side: "right", canTone: true },
  "ready.cta": { label: "Call to action band", ready: true, tone: "yellow", pattern: "pat-rays", canTone: true },
  "ready.quote": { label: "Big quote", ready: true, tone: "pink", canTone: true },
};

export const READY_TYPES = Object.entries(TYPES)
  .filter(([, t]) => t.ready)
  .map(([type, t]) => ({ type, label: t.label }));

/** Header sections of section pages take their look from the section (blog = lilac, Nib…). */
export const HEADER_LOOK: Record<string, { tone: Tone; pattern: string; character: CharacterId }> = {
  blog: { tone: "lilac", pattern: "pat-blog", character: "nib" },
  automations: { tone: "mint", pattern: "pat-automations", character: "cog" },
  "ai-edge": { tone: "blue", pattern: "pat-ai", character: "zed" },
  templates: { tone: "pink", pattern: "pat-templates", character: "copycat" },
  masterclasses: { tone: "yellow", pattern: "pat-masterclasses", character: "miss-deck" },
  "book-a-call": { tone: "mint", pattern: "pat-call", character: "tring" },
};

const S = (id: string, type = id): SectionConf => ({ id, type });

/** Every editable page: where it lives and its sections as designed. */
export const PAGES: Record<PageKey, { label: string; path: string; sections: SectionConf[] }> = {
  home: {
    label: "Homepage",
    path: "/",
    sections: ["banner", "blog", "automations", "ai", "templates", "masterclasses", "newsletter", "call", "about", "stickers"].map((k) => S(k, `home.${k}`)),
  },
  blog: { label: "Blog", path: "/blog", sections: [S("header"), S("list", "fixed"), S("end", "fixed")] },
  automations: { label: "Automations", path: "/automations", sections: [S("header"), S("list", "fixed"), S("end", "fixed")] },
  "ai-edge": { label: "AI in Marketing", path: "/ai-in-marketing", sections: [S("header"), S("list", "fixed"), S("end", "fixed")] },
  templates: { label: "Templates", path: "/templates", sections: [S("header"), S("list", "fixed"), S("how", "fixed"), S("faq", "fixed"), S("end", "fixed")] },
  masterclasses: { label: "Masterclasses", path: "/masterclasses", sections: [S("header"), S("body", "fixed")] },
  "book-a-call": { label: "Book a Call", path: "/book-a-call", sections: [S("header"), S("body", "fixed")] },
  newsletter: { label: "Newsletter", path: "/newsletter", sections: [S("body", "fixed")] },
  about: { label: "About", path: "/about", sections: [S("body", "fixed")] },
  stickers: { label: "Sticker shop", path: "/stickers", sections: [S("body", "fixed")] },
};

export const pageFromPath = (path: string) => (Object.keys(PAGES) as PageKey[]).find((k) => PAGES[k].path === path) ?? null;

/**
 * The page as it should show: the saved list, with any section the design has that the
 * saved list lacks (a new built-in section) added back at its place, and saved built-ins
 * that no longer exist dropped.
 */
export function resolveLayout(key: PageKey, saved?: PageLayout | null): PageLayout {
  const defaults = PAGES[key].sections;
  if (!saved?.sections?.length) return { sections: defaults };
  const known = new Set(defaults.map((s) => s.id));
  const list = saved.sections.filter((s) => TYPES[s.type] && (TYPES[s.type].ready || known.has(s.id)));
  for (const [i, d] of defaults.entries()) {
    if (!list.some((s) => s.id === d.id)) list.splice(Math.min(i, list.length), 0, d);
  }
  return { sections: list };
}

export const DEFAULT_SITE: SiteLayout = {
  nav: [
    { href: "/blog", label: "Blog" },
    { href: "/automations", label: "Automations" },
    { href: "/ai-in-marketing", label: "AI in Marketing" },
    { href: "/templates", label: "Templates" },
    { href: "/masterclasses", label: "Masterclasses" },
  ],
  footer: [
    {
      title: "Read",
      links: [
        { href: "/start-here", label: "Start here" },
        { href: "/blog", label: "Blog" },
        { href: "/automations", label: "Automations" },
        { href: "/ai-in-marketing", label: "AI in Marketing" },
        { href: "/newsletter", label: "Newsletter" },
      ],
    },
    {
      title: "Get",
      links: [
        { href: "/templates", label: "Templates" },
        { href: "/masterclasses", label: "Masterclasses" },
        { href: "/masterclasses/ebooks", label: "E-books" },
        { href: "/stickers", label: "Sticker packs" },
      ],
    },
    {
      title: "Talk",
      links: [
        { href: "/book-a-call", label: "Book a Call" },
        { href: "/masterclasses/host", label: "Host a masterclass" },
        { href: "/about", label: "About" },
        { href: "mailto:{email}", label: "Email" },
      ],
    },
  ],
};

/** Contrast of two #rrggbb colours (WCAG). Under 4.5 is hard to read for normal text. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const n = hex.replace("#", "");
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const c = parseInt(n.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Stickers never go on these pages. */
export const NO_STICKERS = [/^\/checkout/, /^\/signin/, /^\/account/, /^\/(privacy|terms|refunds|cookies)/];
