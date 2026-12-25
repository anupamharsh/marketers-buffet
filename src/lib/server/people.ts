import "server-only";
import { createHmac } from "node:crypto";
import { q } from "./db";
import { addToNewsletter, removeFromNewsletter } from "./brevo";
import type { SourceCode } from "@/lib/sources";

/**
 * One email is one person (mb.people). Every form that saves an email calls
 * `remember`, which adds a source row (mb.email_sources) and never overwrites the
 * first source. Only people who agreed go on the Brevo newsletter list.
 */
export type Remember = {
  email: string;
  source: SourceCode;
  /** Agreed to the newsletter on this form. */
  consent: boolean;
  /** The exact words they agreed to (from WORDING in src/lib/sources.ts). */
  wording?: string | null;
  /** Same-site path; anything else is dropped. */
  page?: unknown;
  item?: string | null;
  utm?: unknown;
  userId?: string | null;
  /** Outside id (order, booking): the same ref is saved once. */
  ref?: string | null;
};

/** A same-site path, without the query, or null. */
export function cleanPage(v: unknown) {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//")) return null;
  return v.split(/[?#]/)[0].slice(0, 200) || null;
}

/** Campaign details from the browser: only utm_* style keys with short string values. */
export function cleanUtm(v: unknown) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 10)) {
    if (/^[a-z_]{2,30}$/.test(k) && typeof val === "string" && val) out[k] = val.slice(0, 120);
  }
  return Object.keys(out).length ? out : null;
}

export async function remember(r: Remember): Promise<{ saved: boolean }> {
  const email = r.email.trim().toLowerCase();
  if (!email) return { saved: false };
  const utm = cleanUtm(r.utm);
  const rows = await q<{ first_source: string; newsletter: boolean; brevo_synced: boolean }>(
    `insert into mb.people (email, user_id, first_source, latest_source, newsletter)
     values ($1, $2, $3, $3, $4)
     on conflict (email) do update set
       latest_source = excluded.latest_source,
       newsletter = mb.people.newsletter or excluded.newsletter,
       user_id = coalesce(mb.people.user_id, excluded.user_id),
       updated_at = now()
     returning first_source, newsletter, brevo_synced`,
    [email, r.userId ?? null, r.source, r.consent],
  );
  const added = await q(
    `insert into mb.email_sources (email, source, page, item, utm, consent, consent_text, ref)
     values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)
     on conflict do nothing
     returning id`,
    [email, r.source, cleanPage(r.page), r.item ? r.item.slice(0, 200) : null, utm ? JSON.stringify(utm) : null, r.consent, r.consent ? (r.wording ?? null) : null, r.ref ?? null],
  );
  // Brevo keeps the first source, so it matches the dashboard.
  if (r.consent) {
    const ok = await addToNewsletter(email, { SOURCE: rows[0]?.first_source ?? r.source });
    if (ok && !rows[0]?.brevo_synced) await q("update mb.people set brevo_synced = true where email = $1", [email]);
  }
  return { saved: added.length > 0 };
}

/** Is this person on the newsletter list? */
export async function onNewsletter(email: string) {
  const rows = await q<{ newsletter: boolean }>("select newsletter from mb.people where email = lower($1)", [email]);
  return rows[0]?.newsletter ?? false;
}

/** Account settings switch turned off: off our list and Brevo's. Sources stay. */
export async function leaveNewsletter(email: string) {
  await q("update mb.people set newsletter = false, updated_at = now() where email = lower($1)", [email]);
  await removeFromNewsletter(email.toLowerCase());
}

/** Has this email already got a source of this kind? */
export async function hasSource(email: string, source: SourceCode) {
  const rows = await q("select 1 from mb.email_sources where email = lower($1) and source = $2 limit 1", [email, source]);
  return rows.length > 0;
}

/** Lets the browser that just signed up answer "What do you work on?" for that email only. */
export const answerToken = (email: string) => createHmac("sha256", process.env.IP_HASH_SALT || "dev-salt").update(`nl-answer:${email}`).digest("hex").slice(0, 32);

/** Real reader count (people on the list now). */
export async function readerCount() {
  const r = await q<{ n: number }>("select count(*)::int as n from mb.people where newsletter").catch(() => [{ n: 0 }]);
  return r[0]?.n ?? 0;
}
