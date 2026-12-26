import type { Pic } from "./types";

/*
 * Masterclasses and e-books (round 1 functional spec). Shared by the site, the account
 * page and the admin. Private fields (meeting link, recording link, slides, e-book file)
 * are only on the server copy; the browser gets `PublicMasterclass` / `PublicEbook`.
 */

export type Masterclass = {
  slug: string;
  title: string;
  /** One line under the title on the card. */
  line: string;
  /** Topic, for "Want a full course on this?" and filters. */
  topic: string;
  cover?: Pic;
  guest: { name: string; role: string; photo?: Pic; bio: string; links: { label: string; url: string }[]; brands: string[] };
  /** Start, as an ISO date and time (stored in UTC, shown in IST). */
  startsAt: string;
  minutes: number;
  /** Rupees. */
  price: number;
  earlyPrice?: number | null;
  earlyUntil?: string | null;
  /** Seat limit; empty = no limit. */
  seats?: number | null;
  language: string;
  learn: string[];
  forWho: string[];
  notFor: string[];
  agenda: { time: string; text: string }[];
  gets: string[];
  faq: { q: string; a: string }[];
  /** Refund or transfer rule, shown beside the button. */
  refund: string;
  /** Days the recording stays open after the session; 0 = lifetime. */
  recordingDays: number;
  /** After the session: price to buy the recording (empty = not for sale). */
  recordingPrice?: number | null;
  /** Members (signed-in) can book before this time; everyone after. Empty = open to all. */
  publicFrom?: string | null;
  cancelled?: boolean;
  /** Guest share in percent, and whether it is paid out. */
  share: number;
  payout: "pending" | "paid";
  // Private: never sent to the browser.
  meeting?: string;
  recording?: string;
  slidesKey?: string;
};
export type PublicMasterclass = Omit<Masterclass, "meeting" | "recording" | "slidesKey" | "share" | "payout"> & { hasRecording: boolean; hasSlides: boolean };

export type Ebook = {
  slug: string;
  title: string;
  /** One-line promise. */
  promise: string;
  topic: string;
  author: string;
  authorBio: string;
  pages: number;
  formats: ("PDF" | "EPUB")[];
  /** Rupees; null = free. */
  price: number | null;
  cover?: Pic;
  chapters: string[];
  whoFor: string[];
  /** 2 or 3 sample pages, as pictures. */
  samples: Pic[];
  /** A masterclass on the same topic. */
  related?: string;
  /** Stamp the buyer's email at the foot of every PDF page. */
  watermark: boolean;
  // Private
  fileKey?: string;
};
export type PublicEbook = Omit<Ebook, "fileKey"> & { hasFile: boolean };

export type McState = "upcoming" | "few" | "soldout" | "live" | "ended" | "cancelled";

export const endOf = (m: Pick<Masterclass, "startsAt" | "minutes">) => Date.parse(m.startsAt) + m.minutes * 60_000;

/** Upcoming, Few seats left, Sold out, Live now, Ended (functional spec). */
export function mcState(m: Pick<Masterclass, "startsAt" | "minutes" | "cancelled">, left: number | null, now = Date.now()): McState {
  if (m.cancelled) return "cancelled";
  const start = Date.parse(m.startsAt);
  if (now >= endOf(m)) return "ended";
  if (now >= start) return "live";
  if (left === 0) return "soldout";
  if (left !== null && left <= 10) return "few";
  return "upcoming";
}

/** The ticket price now: the early-bird price until its end date. */
export function priceNow(m: Pick<Masterclass, "price" | "earlyPrice" | "earlyUntil">, now = Date.now()) {
  return m.earlyPrice && m.earlyUntil && now < Date.parse(m.earlyUntil) ? m.earlyPrice : m.price;
}

/** "Sat 14 Feb 2027, 7:00 pm IST" */
export function whenIST(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const time = d.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
  return `${day}, ${time} IST`;
}

/** The join link opens 15 minutes before the start (functional spec). */
export const JOIN_EARLY_MIN = 15;

/** Add to Google Calendar (the .ics file covers Apple and Outlook). */
export function googleCalendarLink(m: Pick<Masterclass, "title" | "startsAt" | "minutes" | "slug">, site: string) {
  const f = (t: number) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = Date.parse(m.startsAt);
  const p = new URLSearchParams({ action: "TEMPLATE", text: `Masterclass: ${m.title}`, dates: `${f(start)}/${f(start + m.minutes * 60_000)}`, details: `Your join link is in your account 15 minutes before the start: ${site}/account?tab=calls`, location: `${site}/masterclasses/${m.slug}` });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** An .ics calendar file for one session (Apple, Outlook, Google). */
export function icsFile(m: Pick<Masterclass, "title" | "startsAt" | "minutes" | "slug">, site: string) {
  const f = (t: number) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = Date.parse(m.startsAt);
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Marketers Buffet//Masterclass//EN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${m.slug}@marketersbuffet.com`,
    `DTSTAMP:${f(Date.now())}`,
    `DTSTART:${f(start)}`,
    `DTEND:${f(start + m.minutes * 60_000)}`,
    `SUMMARY:${esc(`Masterclass: ${m.title}`)}`,
    `DESCRIPTION:${esc(`The join link is in your account 15 minutes before the start: ${site}/account?tab=calls`)}`,
    `URL:${site}/masterclasses/${m.slug}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Masterclass in 30 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** The sample card shown until the first real session (functional spec, "Sample event"). */
export const SAMPLE_MASTERCLASS: PublicMasterclass = {
  slug: "sample",
  title: "Writing hooks that stop the scroll",
  line: "Three hook patterns, rewritten live on your own posts.",
  topic: "Copy and content",
  guest: { name: "Sample Guest", role: "Content Lead", bio: "A placeholder guest, to show how a session page looks.", links: [], brands: [] },
  startsAt: "2099-01-01T13:30:00.000Z",
  minutes: 75,
  price: 299,
  earlyPrice: 199,
  earlyUntil: "2099-01-01T00:00:00.000Z",
  seats: null,
  language: "English",
  learn: ["Why the first line decides the rest", "Three hook patterns that work on Reels, LinkedIn and email", "How to test a hook in a day, not a month"],
  forWho: ["Marketers who write their own posts", "Founders posting on LinkedIn", "Creators who want repeatable formats"],
  notFor: ["People looking for a full content strategy course"],
  agenda: [
    { time: "0:00", text: "The three-second rule, with real examples" },
    { time: "0:20", text: "Three hook patterns, taken apart" },
    { time: "0:45", text: "Rewriting your hooks live" },
    { time: "1:00", text: "Questions" },
  ],
  gets: ["Live session and Q&A", "The recording, for 30 days", "The slides", "A hook sheet template", "A certificate of attendance"],
  faq: [],
  refund: "Move your seat to another session up to 24 hours before.",
  recordingDays: 30,
  hasRecording: false,
  hasSlides: false,
};

/** Questions written as "## Question" then the answer (Site text, markdown). */
export function faqFrom(md: string) {
  const out: { q: string; a: string }[] = [];
  for (const block of md.split(/^##\s+/m).slice(1)) {
    const [q, ...rest] = block.split("\n");
    const a = rest.join("\n").trim();
    if (q.trim() && a) out.push({ q: q.trim(), a });
  }
  return out;
}
