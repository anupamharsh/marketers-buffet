import { NextResponse } from "next/server";
import { getUser } from "@/lib/server/auth";
import { error, readJson } from "@/lib/server/security";
import { hasSource, remember } from "@/lib/server/people";
import { WORDING } from "@/lib/sources";

/**
 * Called by the browser once per session after sign-in. A new account gets its
 * "signup" source label (with the page they came from). If the sign-in page's
 * newsletter box was ticked, that agreement is saved too. Repeats do nothing.
 * Body: { newsletter?, page?, utm? }
 */
export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  if (!user.email) return NextResponse.json({ ok: true });
  const b = (await readJson<{ newsletter?: unknown; page?: unknown; utm?: unknown }>(req)) ?? {};
  const consent = b.newsletter === true;
  if (consent || !(await hasSource(user.email, "signup"))) {
    await remember({ email: user.email, source: "signup", consent, wording: WORDING.newsletterTick, page: b.page, utm: b.utm, userId: user.id });
  }
  return NextResponse.json({ ok: true });
}
