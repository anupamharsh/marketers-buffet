import "server-only";
import { unstable_cache } from "next/cache";
import { q } from "./db";
import { pic, str, url, ValidationError, cleanSlug } from "./validate";
import { endOf, type Ebook, type Masterclass, type PublicEbook, type PublicMasterclass } from "@/content/events";

/* Masterclasses and e-books: records in mb.masterclasses and mb.ebooks (data as JSON). */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const lines = (v: unknown, n: number, max = 300) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : [])
    .map((x) => str(x, max))
    .filter(Boolean)
    .slice(0, n);
const money = (v: unknown) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n < 0 || n > 500000) throw new ValidationError("Prices are whole rupees, 0 to 5,00,000.");
  return n;
};
const iso = (v: unknown, label: string, required = false) => {
  const s = str(v, 40);
  if (!s) {
    if (required) throw new ValidationError(`${label} is required.`);
    return null;
  }
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new ValidationError(`${label} isn't a valid date and time.`);
  return new Date(t).toISOString();
};
const FILE_KEY = /^[a-z0-9][a-z0-9-]*\/[\w.-]{1,120}$/i;

// ── Masterclasses ───────────────────────────────────────────────────

export function cleanMasterclass(slug: string, o: unknown): Masterclass {
  if (!isObj(o)) throw new ValidationError("Bad request");
  const g = isObj(o.guest) ? o.guest : {};
  const minutes = Math.round(Number(o.minutes));
  if (!(minutes >= 15 && minutes <= 480)) throw new ValidationError("Length is 15 to 480 minutes.");
  const price = money(o.price) ?? 0;
  const seats = o.seats === "" || o.seats === null || o.seats === undefined ? null : Math.round(Number(o.seats));
  if (seats !== null && !(seats >= 1 && seats <= 10000)) throw new ValidationError("Seats are 1 to 10,000, or empty for no limit.");
  const share = Math.round(Number(o.share ?? 60));
  const out: Masterclass = {
    slug,
    title: str(o.title, 140, { required: true, label: "Title" }),
    line: str(o.line, 200),
    topic: str(o.topic, 60) || "Marketing",
    cover: pic(o.cover, "Masterclass cover"),
    guest: {
      name: str(g.name, 80, { required: true, label: "Guest name" }),
      role: str(g.role, 120),
      photo: pic(g.photo, str(g.name, 80) || "Guest"),
      bio: str(g.bio, 1500),
      links: arr(g.links)
        .slice(0, 6)
        .flatMap((l) => (isObj(l) && str(l.url, 500) ? [{ label: str(l.label, 40) || "Link", url: url(l.url, { allowEmpty: false }) }] : [])),
      brands: lines(g.brands, 12, 60),
    },
    startsAt: iso(o.startsAt, "Date and time", true)!,
    minutes,
    price,
    earlyPrice: money(o.earlyPrice),
    earlyUntil: iso(o.earlyUntil, "Early-bird end"),
    seats,
    language: str(o.language, 40) || "English",
    learn: lines(o.learn, 5),
    forWho: lines(o.forWho, 5),
    notFor: lines(o.notFor, 5),
    agenda: arr(o.agenda)
      .slice(0, 12)
      .flatMap((a) => (isObj(a) && str(a.text, 200) ? [{ time: str(a.time, 12), text: str(a.text, 200) }] : [])),
    gets: lines(o.gets, 8),
    faq: arr(o.faq)
      .slice(0, 12)
      .flatMap((f) => (isObj(f) && str(f.q, 200) && str(f.a, 1000) ? [{ q: str(f.q, 200), a: str(f.a, 1000) }] : [])),
    refund: str(o.refund, 400) || "Move your seat to another session up to 24 hours before. No refunds after the session starts.",
    recordingDays: Math.max(0, Math.min(3650, Math.round(Number(o.recordingDays ?? 30)) || 0)),
    recordingPrice: money(o.recordingPrice),
    publicFrom: iso(o.publicFrom, "Open to everyone from"),
    cancelled: o.cancelled === true || undefined,
    share: Number.isFinite(share) ? Math.max(0, Math.min(100, share)) : 60,
    payout: o.payout === "paid" ? "paid" : "pending",
    meeting: o.meeting ? url(o.meeting) : undefined,
    recording: o.recording ? url(o.recording) : undefined,
    slidesKey: typeof o.slidesKey === "string" && FILE_KEY.test(o.slidesKey) ? o.slidesKey : undefined,
  };
  if (out.earlyPrice !== null && out.earlyPrice !== undefined && out.earlyPrice >= price) throw new ValidationError("The early-bird price must be lower than the price.");
  return out;
}

export const toPublicMc = (m: Masterclass): PublicMasterclass => {
  const { meeting, recording, slidesKey, share, payout, ...rest } = m;
  void meeting;
  void share;
  void payout;
  return { ...rest, hasRecording: Boolean(recording), hasSlides: Boolean(slidesKey) };
};

type McRow = { slug: string; status: "draft" | "published"; data: Masterclass; announced: boolean; updated_at: string };

const cachedMcs = unstable_cache(async () => q<McRow>("select slug, status, data, announced, updated_at::text from mb.masterclasses where status = 'published'"), ["mb-masterclasses"], { tags: ["content"], revalidate: 300 });

/** Published sessions, soonest first (full records: server use only). */
export async function getMasterclasses(): Promise<Masterclass[]> {
  const rows = await cachedMcs().catch(() => [] as McRow[]);
  return rows.map((r) => ({ ...r.data, slug: r.slug })).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}
export const getMasterclass = async (slug: string) => (await getMasterclasses()).find((m) => m.slug === slug);

/** Paid seats per session (live numbers, not cached). */
export async function seatsTaken(slugs?: string[]) {
  const rows = await q<{ slug: string; n: number }>(
    `select i.slug, count(*)::int as n from mb.order_items i join mb.orders o on o.id = i.order_id
     where i.kind = 'masterclass' and o.status = 'paid' ${slugs ? "and i.slug = any($1)" : ""} group by i.slug`,
    slugs ? [slugs] : [],
  ).catch(() => []);
  return Object.fromEntries(rows.map((r) => [r.slug, r.n])) as Record<string, number>;
}
export const seatsLeft = (m: Masterclass, taken: number) => (m.seats ? Math.max(0, m.seats - taken) : null);

/** Ticket holders: everyone with a paid order for the session (by email). */
export async function ticketHolders(slug: string) {
  return q<{ email: string; user_id: string | null; paid_at: string; amount: number; order_id: string }>(
    `select distinct on (lower(o.email)) lower(o.email) as email, o.user_id, o.paid_at, i.amount, o.razorpay_order_id as order_id
     from mb.order_items i join mb.orders o on o.id = i.order_id
     where i.kind = 'masterclass' and i.slug = $1 and o.status = 'paid' and o.email is not null
     order by lower(o.email), o.paid_at`,
    [slug],
  );
}

export async function hasTicket(slug: string, user: { id: string; email: string | null }) {
  const rows = await q(
    `select 1 from mb.order_items i join mb.orders o on o.id = i.order_id
     where i.kind = 'masterclass' and i.slug = $1 and o.status = 'paid' and (o.user_id = $2 or lower(o.email) = lower($3)) limit 1`,
    [slug, user.id, user.email ?? ""],
  );
  return rows.length > 0;
}

/** Can the recording still be opened? */
export const recordingOpen = (m: Masterclass, now = Date.now()) => Boolean(m.recording) && now >= endOf(m) && (m.recordingDays === 0 || now < endOf(m) + m.recordingDays * 86_400_000);

// ── E-books ─────────────────────────────────────────────────────────

export function cleanEbook(slug: string, o: unknown): Ebook {
  if (!isObj(o)) throw new ValidationError("Bad request");
  const formats = arr(o.formats).filter((f): f is "PDF" | "EPUB" => f === "PDF" || f === "EPUB");
  return {
    slug,
    title: str(o.title, 140, { required: true, label: "Title" }),
    promise: str(o.promise, 200),
    topic: str(o.topic, 60) || "Marketing",
    author: str(o.author, 80) || "Anupam Harsh",
    authorBio: str(o.authorBio, 800),
    pages: Math.max(0, Math.min(2000, Math.round(Number(o.pages)) || 0)),
    formats: formats.length ? [...new Set(formats)] : ["PDF"],
    price: money(o.price),
    cover: pic(o.cover, "E-book cover"),
    chapters: lines(o.chapters, 40, 160),
    whoFor: lines(o.whoFor, 5),
    samples: arr(o.samples)
      .slice(0, 3)
      .map((p) => pic(p, "Sample page"))
      .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    related: typeof o.related === "string" && o.related ? cleanSlug(o.related) : undefined,
    watermark: o.watermark !== false,
    fileKey: typeof o.fileKey === "string" && FILE_KEY.test(o.fileKey) ? o.fileKey : undefined,
  };
}
export const toPublicEbook = (e: Ebook): PublicEbook => {
  const { fileKey, ...rest } = e;
  return { ...rest, hasFile: Boolean(fileKey) };
};

type EbRow = { slug: string; status: "draft" | "published"; data: Ebook; updated_at: string };
const cachedEbooks = unstable_cache(async () => q<EbRow>("select slug, status, data, updated_at::text from mb.ebooks where status = 'published' order by updated_at desc"), ["mb-ebooks"], { tags: ["content"], revalidate: 300 });

export async function getEbooks(): Promise<Ebook[]> {
  const rows = await cachedEbooks().catch(() => [] as EbRow[]);
  return rows.map((r) => ({ ...r.data, slug: r.slug }));
}
export const getEbook = async (slug: string) => (await getEbooks()).find((e) => e.slug === slug);
