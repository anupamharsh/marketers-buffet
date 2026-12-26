import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { guard, isEmail, readJson, error } from "@/lib/server/security";
import { getUser } from "@/lib/server/auth";
import { remember } from "@/lib/server/people";
import { getEbook } from "@/lib/server/events";
import { ebookLink } from "@/lib/server/links";
import { WORDING } from "@/lib/sources";

/** Free e-book: an email (skipped when signed in), then a 30-minute link to the stamped file. */
export async function POST(req: Request) {
  const b = await readJson<{ slug?: unknown; email?: unknown; consent?: unknown; page?: unknown; utm?: unknown; token?: unknown }>(req);
  const e = typeof b?.slug === "string" ? await getEbook(b.slug) : undefined;
  if (!b || !e || !e.fileKey) return error(404, "not_found", "That e-book isn't available.");
  if (e.price !== null) return error(402, "paid", "This one is paid. Use Buy now.");
  const user = await getUser(req);
  const email = user?.email ?? (isEmail(b.email) ? b.email.trim().toLowerCase() : null);
  if (!email) return error(422, "invalid_email", "Add your email and the download starts right away.");
  if (!user) {
    const blocked = await guard(req, "download", b.token);
    if (blocked) return blocked;
  }
  // E-books share the "E-book" label; free ones say so in the item.
  await remember({ email, source: "ebook_purchase", consent: b.consent === true, wording: WORDING.newsletterTick, page: b.page, item: `${e.slug} (free)`, utm: b.utm, userId: user?.id });
  await q("insert into mb.ebook_downloads (slug, email, user_id) values ($1,$2,$3)", [e.slug, email, user?.id ?? null]);
  return NextResponse.json({ ok: true, links: [{ label: `${e.title} (${e.formats[0] ?? "PDF"})`, url: ebookLink(e.slug, email) }] });
}
