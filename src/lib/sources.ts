/**
 * Email source labels (round 2 handoff, "Where each email came from").
 * Shared by the forms (the words people see) and the server (the words it saves),
 * so the saved consent wording is always exactly what was on screen.
 */
import type { TablerName } from "@/components/ui/tabler";

export const SOURCE_CODES = [
  "signup",
  "newsletter",
  "popup",
  "masterclass_waitlist",
  "masterclass_purchase",
  "template_free",
  "template_purchase",
  "template_sample",
  "sticker_purchase",
  "ebook_purchase",
  "call",
  "comment",
  "host",
] as const;
export type SourceCode = (typeof SOURCE_CODES)[number];

export const isSource = (v: unknown): v is SourceCode => typeof v === "string" && (SOURCE_CODES as readonly string[]).includes(v);

/** Admin look: label, where it is asked, colour, icon, and ₹ for purchases. */
export const SOURCES: Record<SourceCode, { label: string; where: string; bg: string; fg: string; icon: TablerName; paid?: boolean }> = {
  signup: { label: "Account", where: "Sign up", bg: "#2b4bea", fg: "#ffffff", icon: "user" },
  newsletter: { label: "Newsletter", where: "Newsletter page, homepage, strip", bg: "#d9c8ff", fg: "#1a0b4b", icon: "mail" },
  popup: { label: "Popup", where: "Timed popup", bg: "#3a2a73", fg: "#ffffff", icon: "sparkles" },
  masterclass_waitlist: { label: "Masterclass waitlist", where: "Tell me first", bg: "#ffc72c", fg: "#1a0b4b", icon: "video" },
  masterclass_purchase: { label: "Masterclass ticket", where: "Checkout", bg: "#ffc72c", fg: "#1a0b4b", icon: "video", paid: true },
  template_free: { label: "Free template", where: "Template download", bg: "#ff9ad5", fg: "#1a0b4b", icon: "template" },
  template_purchase: { label: "Paid template", where: "Checkout", bg: "#ff9ad5", fg: "#1a0b4b", icon: "template", paid: true },
  template_sample: { label: "Template sample", where: "Free pages of a paid template", bg: "#ffd0ec", fg: "#1a0b4b", icon: "file-text" },
  sticker_purchase: { label: "Sticker pack", where: "Checkout", bg: "#ff6a3d", fg: "#1a0b4b", icon: "star", paid: true },
  ebook_purchase: { label: "E-book", where: "Checkout", bg: "#ff6a3d", fg: "#1a0b4b", icon: "notebook", paid: true },
  call: { label: "Call", where: "Book a Call", bg: "#9fe8c0", fg: "#1a0b4b", icon: "phone" },
  comment: { label: "Comment or request", where: "End of page", bg: "#e4e2ea", fg: "#1a0b4b", icon: "message-circle" },
  host: { label: "Host application", where: "Host a masterclass", bg: "#1a0b4b", fg: "#ffffff", icon: "briefcase" },
};

/** The words beside each email box and tick box. Changing one changes what is saved from then on. */
export const WORDING = {
  /** Under newsletter forms: signing up is the agreement. */
  newsletterForm: "One letter every two weeks. Unsubscribe in one click.",
  /** Tick box on every other form. Starts empty. */
  newsletterTick: "Also send me the newsletter, every two weeks. Unsubscribe any time.",
  /** Account settings switch. */
  accountSwitch: "Newsletter: what moved in marketing, every two weeks.",
} as const;

/** Why each form asks for an email. */
export const WHY = {
  waitlist: "We'll email you once, when the first masterclass opens.",
  templateFree: "For your download link.",
  sample: "We'll email you the sample pages.",
  checkout: "For your receipt and download link.",
} as const;

/** sessionStorage key: the sign-in page's tick box, read once the account exists. */
export const SIGNUP_PREF = "mb-signup-pref";
