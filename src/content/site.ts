import type { CharacterId } from "@/components/brand/Character";

export const site = {
  name: "Marketers Buffet",
  owner: "Anupam Harsh",
  role: "Marketing Executive",
  company: "Royal Brothers",
  city: "Bengaluru",
  // No public phone number (client decision, 24 Dec 2026). Email and the booking page only.
  email: "marketersbuffet@gmail.com",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://marketersbuffet.com",
  description: "How marketing really works, from the inside. Blog, automations, AI in marketing, templates and masterclasses from Anupam Harsh.",
  instagram: "https://www.instagram.com/marketersbuffet/",
  linkedin: "https://www.linkedin.com/in/anupamh/",
  tagline: "The work behind the work.",
};

/** Menu (round 2): these five, then search, Book a Call and the account button. Newsletter moved to the footer. */
export const nav = [
  { href: "/blog", label: "Blog" },
  { href: "/automations", label: "Automations" },
  { href: "/ai-in-marketing", label: "AI in Marketing" },
  { href: "/templates", label: "Templates" },
  { href: "/masterclasses", label: "Masterclasses" },
];

export const legal = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refunds", label: "Refunds" },
  { href: "/cookies", label: "Cookies" },
];

export const CALL_TOPICS = ["Campaign feedback", "Content strategy", "Career guidance", "Freelance projects"];

export const SKILLS = ["Brand Strategy", "Social Media", "Personal Branding", "CRM", "Influencer campaigns", "Performance ads", "Newsletters", "Automation", "AI in marketing"];

export type Tone = "yellow" | "lilac" | "mint" | "blue" | "pink" | "offwhite" | "indigo";

/**
 * Each section owns a colour and a character (handoff, "Other pages" + design 08).
 * The header copy is from design 08 (page headers).
 */
export type SectionInfo = {
  key: string;
  href: string;
  label: string;
  tone: Tone;
  character: CharacterId;
  title: string;
  intro: string;
};

export const SECTIONS: Record<"blog" | "automations" | "ai-edge" | "templates" | "masterclasses" | "newsletter" | "book-a-call", SectionInfo> = {
  blog: { key: "blog", href: "/blog", label: "Blog", tone: "lilac", character: "nib", title: "Written at 1 am. Edited at 9.", intro: "Essays, teardowns and quick tips from the week's work. Nib only breaks under deadline." },
  automations: { key: "automations", href: "/automations", label: "Automations", tone: "mint", character: "cog", title: "Do it once. Then nap.", intro: "Small systems that take repeat work off your plate, with the steps written down." },
  "ai-edge": { key: "ai-edge", href: "/ai-in-marketing", label: "AI in Marketing", tone: "blue", character: "zed", title: "We come in peace. And prompts.", intro: "Real prompts, real outputs, and an honest note on what came out weird." },
  templates: { key: "templates", href: "/templates", label: "Templates", tone: "pink", character: "copycat", title: "Go on. Copy it.", intro: "Briefs, hooks and playbooks you can lift without the guilt. Change the names, at least." },
  masterclasses: { key: "masterclasses", href: "/masterclasses", label: "Masterclasses", tone: "yellow", character: "miss-deck", title: "Cameras optional. Questions not.", intro: "Live sessions taught by working marketers, 60 to 90 minutes each. Miss Deck keeps time." },
  newsletter: { key: "newsletter", href: "/newsletter", label: "Newsletter", tone: "lilac", character: "kabu", title: "Delivered by pigeon. Sort of.", intro: "What moved in marketing, every two weeks, in five minutes. Kabu does not do spam." },
  "book-a-call": { key: "book-a-call", href: "/book-a-call", label: "Book a Call", tone: "mint", character: "tring", title: "For once, not an email.", intro: "A free 30-minute intro call for feedback, ideas or a fresh angle. Tring picks up on the first ring." },
};

/**
 * What each character says when tapped on the homepage banner (design 02), with a
 * link to their page. Only Nib's line is drawn; the rest follow the same voice.
 * OWNER REVIEW: every line except Nib's.
 */
export const CHARACTER_LINES: Partial<Record<CharacterId, { line: string; href: string; cta: string }>> = {
  nib: { line: "I write the blog. Mostly at 1 am.", href: "/blog", cta: "Read the blog" },
  cog: { line: "I set it up once. Now I nap.", href: "/automations", cta: "See the automations" },
  zed: { line: "I test every prompt so you don't have to.", href: "/ai-in-marketing", cta: "See the experiments" },
  copycat: { line: "Everything here is free to borrow. Mostly.", href: "/templates", cta: "Grab a template" },
  "miss-deck": { line: "Class starts soon. Phones away.", href: "/masterclasses", cta: "See masterclasses" },
  kabu: { line: "One letter, every two weeks. No spam.", href: "/newsletter", cta: "Get the newsletter" },
  tring: { line: "Pick a slot. I'll ring on time.", href: "/book-a-call", cta: "Book a Call" },
  boo: { line: "I only show up when a page goes missing.", href: "/blog", cta: "Read something" },
  buff: { line: "I'm Buff. Ask me anything about the site.", href: "/blog", cta: "Read the blog" },
};

/**
 * 404 excuses (designs 09 and 10). Copycat and Kabu are from the designs.
 * OWNER REVIEW: the other five.
 */
export const EXCUSES: Partial<Record<CharacterId, string>> = {
  nib: "I was going to write it. Then it was 1 am.",
  cog: "It's automated. I just haven't woken up to check.",
  zed: "I asked the AI where it went. It made something up.",
  copycat: "I did not steal it. I was inspired by it.",
  "miss-deck": "It was marked absent. No note from home.",
  kabu: "I delivered it. Just not to you.",
  tring: "I called it. Straight to voicemail.",
};
