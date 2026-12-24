/**
 * For you (HANDOFF.md "For you: optional questions, better picks", designs 11 to 16).
 * Questions, answer labels, the tags every item can carry, and starter tags for
 * the launch content. Pure data: safe to import from client and server.
 */

export const STAGES = [
  { id: "student", label: "Student", who: "students" },
  { id: "early", label: "Early-career marketer", who: "early-career marketers" },
  { id: "freelancer", label: "Freelancer", who: "freelancers" },
  { id: "founder", label: "Founder", who: "founders" },
  { id: "pro", label: "Working professional", who: "working professionals" },
] as const;

export const TOPICS = [
  { id: "copy", label: "Copy and content" },
  { id: "social", label: "Social and Reels" },
  { id: "ads", label: "Paid ads" },
  { id: "email", label: "Email and push" },
  { id: "seo", label: "SEO" },
  { id: "brand", label: "Brand" },
  { id: "ai", label: "AI tools" },
] as const;

export const GOALS = [
  { id: "better", label: "Do my job better", reason: "Helps you do the job better" },
  { id: "time", label: "Save time", reason: "Saves you time" },
  { id: "ai", label: "Learn AI", reason: "Good for learning AI" },
  { id: "clients", label: "Get clients", reason: "Helps you win clients" },
  { id: "job", label: "Get my first job", reason: "Good for your first job" },
] as const;

export const TIMES = [
  { id: 3, label: "Three minutes" },
  { id: 15, label: "Fifteen minutes" },
  { id: 60, label: "A whole hour" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];
export type TopicId = (typeof TOPICS)[number]["id"];
export type GoalId = (typeof GOALS)[number]["id"];
export type TimeId = (typeof TIMES)[number]["id"];

/** Tags set in the admin on every item ("Tag every item in admin with topics, goals and minutes needed"). */
export type Fit = { topics: TopicId[]; goals: GoalId[]; who: StageId[]; minutes?: number };

export type Answers = {
  v: 1;
  stage?: StageId;
  topics: TopicId[];
  goal?: GoalId;
  time?: TimeId;
  /** One line, emails and phone numbers removed. Dropped after 90 days. */
  stuck?: string;
  stuckAt?: string;
  /** True when the visitor chose "Skip all of it". */
  skipped?: boolean;
  at: string;
};

export const STUCK_MAX = 120;
export const STUCK_DAYS = 90;

/** Removes emails and phone numbers, squashes spaces, trims to one short line. */
export function cleanStuck(v: unknown): string {
  if (typeof v !== "string") return "";
  return v
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, " ")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, STUCK_MAX);
}

const has = <T extends { id: string | number }>(list: readonly T[], v: unknown): v is T["id"] => list.some((x) => x.id === v);

/** Checks answers from the browser or the database. Unknown values are dropped. */
export function cleanAnswers(raw: unknown): Answers | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const stuck = cleanStuck(o.stuck);
  const stuckAt = stuck && typeof o.stuckAt === "string" && !Number.isNaN(Date.parse(o.stuckAt)) ? o.stuckAt : stuck ? new Date().toISOString() : undefined;
  const fresh = stuckAt && Date.now() - Date.parse(stuckAt) < STUCK_DAYS * 864e5;
  return {
    v: 1,
    stage: has(STAGES, o.stage) ? o.stage : undefined,
    topics: Array.isArray(o.topics) ? [...new Set(o.topics.filter((t): t is TopicId => has(TOPICS, t)))] : [],
    goal: has(GOALS, o.goal) ? o.goal : undefined,
    time: has(TIMES, o.time) ? o.time : undefined,
    stuck: fresh ? stuck : undefined,
    stuckAt: fresh ? stuckAt : undefined,
    skipped: o.skipped === true || undefined,
    at: typeof o.at === "string" && !Number.isNaN(Date.parse(o.at)) ? o.at : new Date().toISOString(),
  };
}

/** True when at least one question has an answer. */
export const answered = (a: Answers | null | undefined) => Boolean(a && (a.stage || a.topics.length || a.goal || a.time || a.stuck));

/** Checks tags saved from the admin. */
export function cleanFit(raw: unknown): Fit | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const pick = <T extends { id: string }>(list: readonly T[], v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is T["id"] => has(list, x)))] : []);
  const m = typeof o.minutes === "number" ? Math.round(o.minutes) : Number(o.minutes);
  const fit: Fit = { topics: pick(TOPICS, o.topics), goals: pick(GOALS, o.goals), who: pick(STAGES, o.who) };
  if (Number.isFinite(m) && m > 0) fit.minutes = Math.min(m, 600);
  return fit.topics.length || fit.goals.length || fit.who.length || fit.minutes ? fit : undefined;
}

/*
 * Starter tags for the launch content and the sticker packs (keyed "kind:slug").
 * Used when an item has no tags of its own yet. OWNER REVIEW: adjust in the admin.
 */
const t = (topics: TopicId[], goals: GoalId[], who: StageId[], minutes?: number): Fit => ({ topics, goals, who, minutes });
export const STARTER_FIT: Record<string, Fit> = {
  "blog:why-now": t(["ads", "copy", "brand"], ["better"], ["early", "pro", "founder"]),
  "blog:the-notification-that-said-well-wait": t(["email", "copy"], ["better"], ["early", "pro"]),
  "blog:bike-rental-only-long-weekends": t(["ads", "brand"], ["better", "clients"], ["founder", "pro"]),
  "blog:write-push-notifications-like-a-text": t(["email", "copy"], ["better", "job"], ["student", "early"]),
  "blog:the-three-second-hook-test": t(["copy", "social", "ads"], ["better", "job"], ["student", "early", "freelancer"]),
  "blog:the-case-for-the-ugly-ad": t(["ads", "brand", "social"], ["better"], ["early", "pro", "founder"]),
  "automations:weekly-meta-ads-report": t(["ads"], ["time"], ["pro", "freelancer", "founder"], 45),
  "automations:competitor-push-notification-tracker": t(["email"], ["time", "better"], ["pro", "early"], 30),
  "automations:campaign-calendar-alerts": t(["email", "brand"], ["time"], ["pro"], 20),
  "ai-edge:one-product-photo-five-ad-creatives": t(["ads", "ai", "social"], ["ai", "time"], ["freelancer", "founder", "early"], 15),
  "ai-edge:15-second-reel-from-a-3-line-script": t(["social", "ai"], ["ai", "time"], ["student", "early", "freelancer"], 15),
  "ai-edge:seo-blog-draft-with-a-claude-project": t(["seo", "copy", "ai"], ["ai", "time"], ["freelancer", "early", "pro"], 30),
  "templates:viral-reel-playbook": t(["social"], ["better", "clients"], ["freelancer", "early"], 60),
  "templates:hooks-you-can-use": t(["copy", "social", "ads"], ["better", "job"], ["student", "early", "freelancer"], 3),
  "templates:why-now-campaign-brief": t(["ads", "copy", "brand"], ["better", "clients"], ["pro", "freelancer", "founder"], 15),
  "stickers:internet-things": t([], [], ["student", "early", "pro"], 3),
  "stickers:desk-things": t([], [], ["student", "pro"], 3),
  "stickers:proud-marketer": t(["brand", "copy"], [], ["early", "pro"], 3),
  "stickers:proud-freelancer": t([], ["clients"], ["freelancer"], 3),
  "stickers:proud-founder": t(["brand"], [], ["founder"], 3),
  "stickers:this-is-me": t([], [], ["student", "early"], 3),
  "stickers:corporate": t([], [], ["pro"], 3),
  "stickers:freelancer": t([], ["clients"], ["freelancer"], 3),
  "stickers:entrepreneur": t([], [], ["founder"], 3),
  "stickers:marketing": t(["ads", "brand", "social"], [], ["early", "pro"], 3),
  "stickers:sarcastic": t([], [], ["pro", "early"], 3),
  "stickers:lol": t([], [], ["student", "early"], 3),
  "stickers:punny": t(["seo", "email"], [], ["early", "pro"], 3),
  "stickers:desi-office": t([], [], ["pro", "early"], 3),
};
