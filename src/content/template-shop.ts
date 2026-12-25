import type { Format, Template } from "./types";

/* Template shop wording and rules (round 2 "Templates"), shared by the list and the page. */

const NEEDS: Record<Format, string> = {
  PDF: "Any PDF reader",
  Notion: "A free Notion account",
  Docs: "A Google account (Docs is free)",
  Sheets: "A Google account (Sheets is free)",
  Canva: "A free Canva account",
  ZIP: "A way to open ZIP files (built into Windows and Mac)",
};

/** What you need: the editor's list, or worked out from the formats. */
export const needsOf = (t: Template) => (t.needs?.length ? t.needs : t.formats.map((f) => NEEDS[f]));

/** "Updated Dec 2026" */
export const updatedLine = (t: Template) => (t.updated ? `Updated ${new Date(`${t.updated}T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : null);

export const USE_RULES = {
  yes: ["Use it for your own work", "Use it for client work", "Change it as much as you like"],
  no: ["Resell it, or sell a copy of it", "Share or upload the file for others to download"],
};

export const HOW_IT_WORKS = [
  { title: "Pick it", text: "Read what's inside and who it's for. Free ones ask only for an email." },
  { title: "Get it", text: "Download straight away. The link also arrives by email and stays in your library." },
  { title: "Change the names", text: "Make it yours. Use it for your own work and your clients'." },
];

export const LIST_FAQ = [
  { q: "Are the free ones really free?", a: "Yes. You give an email so the download link can reach you. The newsletter is a separate tick box." },
  { q: "Can I get my file again later?", a: "Yes. Sign in with the same email and it's in My library, along with any updates." },
  { q: "Can I use them for clients?", a: "Yes, for your own work and client work. Just don't resell or share the file itself." },
  { q: "Do you take requests?", a: "Yes. Use the box at the bottom of this page. Copycat reads all of them." },
];

export const PAGE_FAQ = (t: Template) => [
  { q: "Can I get a refund?", a: t.price === null ? "It's free, so there's nothing to refund." : "Digital downloads can't be returned once downloaded. If the file is broken or not what this page describes, email us within 7 days and we'll fix it or send the right file." },
  { q: "Which formats do I get?", a: `${t.formats.join(", ") || "The formats listed above"}. ${t.formats.includes("Notion") || t.formats.includes("Docs") || t.formats.includes("Sheets") ? "Copy links open a copy in your own account." : ""}`.trim() },
  ...(t.price === null ? [] : [{ q: "Do I get an invoice?", a: "The payment email is your receipt. Need one with your company name on it? Email us with the order number." }]),
  { q: "Can my team use it?", a: "Yes, inside your company. Please don't post the file where people outside the team can download it." },
  { q: "What if it gets updated?", a: "You get the new version free. We email you a link, and it's in My library." },
];
