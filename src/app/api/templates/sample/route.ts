import { NextResponse } from "next/server";
import { guard, isEmail, readJson, error } from "@/lib/server/security";
import { getUser } from "@/lib/server/auth";
import { remember } from "@/lib/server/people";
import { getTemplate } from "@/lib/server/content";
import { sendEmail } from "@/lib/server/brevo";
import { esc, letter, siteUrl } from "@/lib/server/mail";
import { WORDING } from "@/lib/sources";

/**
 * Sample pages of a paid template, by email. Saves the email with the "template_sample"
 * label; the newsletter only if the box was ticked.
 * Body: { slug, email?, consent?, page?, utm?, token }
 */
export async function POST(req: Request) {
  const b = await readJson<{ slug?: unknown; email?: unknown; consent?: unknown; page?: unknown; utm?: unknown; token?: unknown }>(req);
  const t = typeof b?.slug === "string" ? await getTemplate(b.slug) : undefined;
  if (!b || !t || !t.sample?.url) return error(404, "not_found", "There's no sample for this one.");
  const user = await getUser(req);
  const email = user?.email ?? (isEmail(b.email) ? b.email.trim().toLowerCase() : null);
  if (!email) return error(422, "invalid_email", "Add your email and we'll send the sample.");
  if (!user) {
    const blocked = await guard(req, "sample", b.token);
    if (blocked) return blocked;
  }
  await remember({ email, source: "template_sample", consent: b.consent === true, wording: WORDING.newsletterTick, page: b.page, item: t.slug, utm: b.utm, userId: user?.id });
  const href = t.sample.url.startsWith("/") ? `${siteUrl()}${t.sample.url}` : t.sample.url;
  const sent = await sendEmail(
    email,
    `Sample pages: ${t.name}`,
    letter(`<p>Hi,</p><p>Here are a few real pages of <strong>${esc(t.name)}</strong>, so you can see how it works before you buy.</p>`, { label: "Open the sample", href }),
  );
  if (!sent) return error(503, "email", "We couldn't send the email just now. Try again in a minute.");
  return NextResponse.json({ ok: true, page: `${siteUrl()}/templates/${t.slug}` });
}
