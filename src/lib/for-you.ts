import { GOALS, STAGES, TIMES, TOPICS, type Answers, type Fit } from "@/content/for-you";

/**
 * Scoring (HANDOFF.md "What gets shown"), shared by the For you page, the
 * homepage card order and the related posts:
 *   +3 for each matching topic, +2 for the goal, +2 for each word that matches
 *   what they are stuck on, +1 if it fits their time, −2 if it does not.
 * The stage answer adds +1 when the item is tagged for that stage, so a card can
 * say "Picked for early-career marketers" (design 16).
 * Step 4 (Buff AI) may re-order the top 20 and rewrite the reason; this list is
 * the fallback when the AI is slow or down.
 */

export type Group = "read" | "work" | "take";
export type Candidate = {
  key: string; // "blog:why-now", "stickers:corporate"
  group: Group;
  label: string; // strip label: "Blog", "Automation", "Free template", "Sticker pack, ₹39"
  tone: "lilac" | "mint" | "blue" | "pink" | "yellow";
  title: string;
  href: string;
  fit: Fit;
  line?: string; // one-line summary (given to Buff AI)
  words: string; // unique lowercase words from the item, space separated
  popular: number; // reads and downloads in the last 28 days
};
export type Picked = Candidate & { score: number; reason: string };

const STOP = new Set("a an and are but can for from get got had has have how into its just like more most much not now our out own per that the their them then there they this too was were what when which who why will with you your about after again also been being does doing done each even ever every here just keep make many must need only over same some such than very week this month please write tell give show want know best good help does should would could".split(" "));

/** Meaningful words from the stuck line: 3+ letters, no filler words. */
export function stuckWords(stuck?: string) {
  if (!stuck) return [];
  return [...new Set(stuck.toLowerCase().match(/[a-z0-9]+/g) ?? [])].filter((w) => w.length >= 3 && !STOP.has(w));
}

/** Word list for matching (built on the server from title, summary and body). */
export function wordsOf(text: string, cap = 400) {
  const seen = new Set<string>();
  for (const w of text.toLowerCase().match(/[a-z0-9]+/g) ?? []) {
    if (w.length >= 3 && !STOP.has(w)) seen.add(w);
    if (seen.size >= cap) break;
  }
  return [...seen].join(" ");
}

export function score(c: Pick<Candidate, "fit" | "words">, a: Answers) {
  const topics = c.fit.topics.filter((t) => a.topics.includes(t));
  const goal = Boolean(a.goal && c.fit.goals.includes(a.goal));
  const stage = Boolean(a.stage && c.fit.who.includes(a.stage));
  const list = ` ${c.words} `;
  const hits = stuckWords(a.stuck).filter((w) => list.includes(` ${w}`)).length; // " lead" also matches "leads"
  const time = a.time && c.fit.minutes ? (c.fit.minutes <= a.time ? 1 : -2) : 0;
  return { total: topics.length * 3 + (goal ? 2 : 0) + hits * 2 + time + (stage ? 1 : 0), topics, goal, stage, hits, time };
}

/** The one plain reason a card shows (design 16): whichever answer added the most points. */
export function reasonFor(s: ReturnType<typeof score>, a: Answers) {
  const options: [number, () => string][] = [
    [s.hits * 2, () => "Close to what you are stuck on"],
    [s.topics.length * 3, () => `Because you work on ${TOPICS.find((t) => t.id === s.topics[0])!.label.toLowerCase()}`],
    [s.goal ? 2 : 0, () => GOALS.find((g) => g.id === a.goal)!.reason],
    [s.stage ? 1 : 0, () => `Picked for ${STAGES.find((x) => x.id === a.stage)!.who}`],
    [s.time > 0 ? 1 : 0, () => `Fits in ${TIMES.find((x) => x.id === a.time)!.label.toLowerCase().replace("a whole hour", "an hour")}`],
  ];
  // Highest points wins; on a tie the earlier one in this list wins.
  const best = options.reduce((x, y) => (y[0] > x[0] ? y : x));
  return best[0] > 0 ? best[1]() : "Popular right now";
}

/** Items sorted best first. With no answers: most read in the last 28 days. */
export function rank<T extends Pick<Candidate, "fit" | "words" | "popular">>(items: T[], a: Answers | null) {
  return items
    .map((c, i) => ({ c, i, s: a ? score(c, a) : null }))
    .sort((x, y) => (y.s?.total ?? 0) - (x.s?.total ?? 0) || y.c.popular - x.c.popular || x.i - y.i)
    .map(({ c, s }) => ({ ...c, score: s?.total ?? 0, reason: s && a ? reasonFor(s, a) : "Popular right now" }));
}

export const GROUPS: { id: Group; title: string }[] = [
  { id: "read", title: "Read first" },
  { id: "work", title: "Try this at work" },
  { id: "take", title: "Take with you" },
];

/** Three groups of three. Items already finished are dropped; nothing shows twice. */
export function picks(all: Candidate[], a: Answers | null, done: Set<string>) {
  const ranked = rank(all.filter((c) => !done.has(c.key)), a);
  const used = new Set<string>();
  return GROUPS.map((g) => {
    const items = ranked.filter((c) => c.group === g.id && !used.has(c.key)).slice(0, 3);
    items.forEach((c) => used.add(c.key));
    return { ...g, items };
  });
}
