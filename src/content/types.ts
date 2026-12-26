/**
 * Content model. Field names follow the developer handoff so these files can
 * be replaced by the CMS without touching the UI.
 */
import type { ToolId } from "./tools";
import type { Fit } from "./for-you";
import type { Doc } from "./doc";
export type { Doc } from "./doc";

/** "dots", "grid" and "contours" are the brand patterns. The older names fall back to the dot field. */
export type Shape = "dots" | "grid" | "contours" | "lines" | "circles" | "waves" | "linecircle";
export type Tone = "indigo" | "lilac" | "coal";
/**
 * A picture chosen for a slot (round 2 "Pictures"). w and h are the file's pixel size,
 * focus is the important spot in % (kept in view when a phone crops the picture).
 */
export type Pic = { src: string; alt: string; w?: number; h?: number; focus?: { x: number; y: number } };
export type Cover = { shape: Shape; tone?: Tone; image?: Pic };
/**
 * Round 2 writing editor fields, shared by every kind. `doc` is the page text from the
 * writing editor; items saved before it have only `body` blocks, which still render.
 */
export type Writing = {
  doc?: Doc;
  /** Top picture, 16:9, optional (posts, automations, AI pages). */
  top?: Pic;
  /** Share picture, 1200 × 630. Without one, a picture is made from the title and character. */
  share?: Pic;
  seoTitle?: string;
  seoDescription?: string;
  tags?: string[];
  /** Sticker rules skip this page (one switch per post). */
  noRules?: boolean;
};

/** Flexible body blocks (handoff: "CMS blocks needed") */
export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "image"; src?: string; alt: string; caption?: string }
  | { type: "gallery"; items: { src?: string; alt: string; caption?: string }[] }
  | { type: "beforeAfter"; before: { src?: string; alt: string; label?: string }; after: { src?: string; alt: string; label?: string } }
  | { type: "video"; url?: string; title: string; caption?: string }
  | { type: "prompt"; prompt: string; output?: string; tool?: ToolId }
  | { type: "flow"; steps: { tool: ToolId; label: string }[]; caption?: string }
  | { type: "steps"; items: { title: string; text: string }[] }
  | { type: "code"; lang?: string; code: string }
  | { type: "table"; head: string[]; rows: string[][]; caption?: string }
  | { type: "quote"; text: string; cite?: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "callout"; title?: string; text: string };

export const BLOG_TAGS = ["Essay", "Teardown", "Quick tip", "Case study"] as const;
export type BlogTag = (typeof BLOG_TAGS)[number];

export const AI_TAGS = ["Ad creative", "Poster", "AI video", "Writing", "Toolkit"] as const;
export type AiTag = (typeof AI_TAGS)[number];

export type Post = {
  slug: string;
  title: string;
  tag: BlogTag;
  hook: string;
  date: string; // ISO YYYY-MM-DD
  cover: Cover;
  featured?: boolean;
  takeaways: [string, string, string];
  body: Block[];
  /** For you tags: topics, goals, who it suits, minutes needed (admin › For you). */
  fit?: Fit;
} & Writing;

export type Automation = {
  slug: string;
  name: string;
  what: string;
  tools: ToolId[];
  date: string;
  cover: Cover;
  body: Block[];
  /** For you tags: topics, goals, who it suits, minutes needed (admin › For you). */
  fit?: Fit;
} & Writing;

export type AiEdge = {
  slug: string;
  title: string;
  tag: AiTag;
  line: string;
  tools: ToolId[];
  date: string;
  cover: Cover;
  body: Block[];
  /** For you tags: topics, goals, who it suits, minutes needed (admin › For you). */
  fit?: Fit;
} & Writing;

export type Format = "PDF" | "Notion" | "Docs" | "Sheets" | "Canva" | "ZIP";
export const TEMPLATE_TYPES = ["Brief", "Playbook", "Tracker", "Calendar", "Deck"] as const;
export type TemplateType = (typeof TEMPLATE_TYPES)[number];

export type Template = {
  slug: string;
  name: string;
  what: string;
  /** null = free. Rupees. "[PRICE]" placeholder until the owner sets it. */
  price: number | null;
  priceTbd?: boolean;
  formats: Format[];
  cover: Cover;
  previews: Cover[];
  inside: string[];
  whoFor: string[];
  /** Object keys in the private "template-files" bucket */
  files: { label: string; key: string }[];
  /** For you tags: topics, goals, who it suits, minutes needed (admin › For you). */
  fit?: Fit;
  /** Writing editor text above and below the template (round 2). */
  docAbove?: Doc;
  docBelow?: Doc;
  /** Round 2 shop details. Empty ones are simply not shown. */
  type?: TemplateType;
  /** "12 pages", "4 tabs" */
  pages?: string;
  version?: string;
  /** Last updated, YYYY-MM-DD */
  updated?: string;
  /** Who should skip it (three lines) */
  skip?: string[];
  /** How to use it, three to five steps */
  steps?: string[];
  /** Optional how-to video (YouTube or a video link) */
  video?: string;
  /** What you need. Empty: worked out from the formats. */
  needs?: string[];
  /** Version history, newest first */
  changes?: { date: string; version?: string; note: string }[];
  /** A sample of a paid template, free to download (public link) */
  sample?: { label: string; url: string };
  /** The wide card at the top of the Templates page */
  featured?: boolean;
} & Omit<Writing, "doc" | "top">;

export type Kind = "blog" | "automations" | "ai-edge" | "templates";
