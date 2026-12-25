/**
 * Buff AI, shared by the chat (browser) and /api/buff (server).
 * HANDOFF.md "Buff AI" and designs 03 to 05.
 */

export type Intent =
  | "ask" // free text
  | "place" // What is this place?
  | "read" // Find me a read
  | "template" // Pick me a template
  | "roast" // Roast my headline (the headline is the question)
  | "explain" // selected text: Explain it simply
  | "example" // selected text: Give me an example
  | "funnier"; // selected text: Make it funnier

export const INTENTS: Intent[] = ["ask", "place", "read", "template", "roast", "explain", "example", "funnier"];

/** Labels the visitor taps, and what they do. */
export const QUICK: Record<string, Intent> = {
  "What is this place?": "place",
  "Find me a read": "read",
  "Pick me a template": "template",
  "Roast my headline": "roast",
  "Explain it simply": "explain",
  "Give me an example": "example",
  "Make it funnier": "funnier",
};
export const START_CHIPS = ["What is this place?", "Find me a read", "Pick me a template", "Roast my headline"];
export const SELECTION_CHIPS = ["Explain it simply", "Give me an example", "Make it funnier"];

export const LIMITS = { question: 400, selected: 1000, page: 2000, turns: 4 };

export type BuffLink = { title: string; href: string; label: string };
export type BuffTurn = { role: "user" | "buff"; text: string };
export type BuffRequest = {
  intent: Intent;
  question?: string;
  selected?: string;
  page?: { path: string; title: string; text: string };
  history?: BuffTurn[];
  /** For you answers, used on the server to rank suggestions. Never sent to the AI. */
  answers?: unknown;
};
export type BuffResponse = { ok: true; text: string; links: BuffLink[]; source: "ai" | "plain" } | { ok: false; message: string };

export const FAIL_TEXT = "Buff is having a moment. Try again in a minute.";

/** Event to open the chat from anywhere (the homepage bar, quick questions). */
export const OPEN_BUFF = "mb:buff";
export type OpenBuff = { intent?: Intent; question?: string };
export function openBuff(detail: OpenBuff = {}) {
  window.dispatchEvent(new CustomEvent<OpenBuff>(OPEN_BUFF, { detail }));
}
