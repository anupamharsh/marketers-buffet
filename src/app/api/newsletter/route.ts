import { NextResponse } from "next/server";
import { guard, isEmail, readJson, error } from "@/lib/server/security";
import { answerToken, remember } from "@/lib/server/people";
import { WORDING } from "@/lib/sources";

/** Forms that post here, and whether the form itself is the newsletter agreement. */
const FORMS = {
  newsletter: { joins: true },
  popup: { joins: true },
  masterclass_waitlist: { joins: false },
} as const;
type Form = keyof typeof FORMS;

/**
 * Newsletter and waitlist sign-ups: Turnstile + rate limit → mb.people with a source
 * label → Brevo (only for people who agreed).
 * Body: { email, source, consent?, page?, utm?, token }
 */
export async function POST(req: Request) {
  const body = await readJson<{ email?: unknown; source?: unknown; item?: unknown; consent?: unknown; page?: unknown; utm?: unknown; token?: unknown }>(req);
  if (!body) return error(400, "invalid", "Something broke on our end. Try again in a moment.");
  if (!isEmail(body.email)) return error(422, "invalid_email", "That email doesn't look right. Check for typos?");
  const blocked = await guard(req, "newsletter", body.token);
  if (blocked) return blocked;
  const source: Form = typeof body.source === "string" && body.source in FORMS ? (body.source as Form) : "newsletter";
  const joins = FORMS[source].joins;
  const consent = joins || body.consent === true;
  await remember({
    email: body.email,
    source,
    consent,
    wording: joins ? WORDING.newsletterForm : WORDING.newsletterTick,
    page: body.page,
    item: typeof body.item === "string" && /^[a-z0-9-]{1,90}$/.test(body.item) ? body.item : null,
    utm: body.utm,
  });
  // Lets this browser answer the optional "What do you work on?" for this email only.
  return NextResponse.json({ ok: true, token: answerToken(body.email.trim().toLowerCase()) });
}

