import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { q } from "@/lib/server/db";
import { remember } from "@/lib/server/people";

/**
 * Cal ID webhook (Cal ID is built on Cal.com and signs the same way:
 * x-cal-signature-256 = HMAC-SHA256(raw body, secret), hex).
 * Events: BOOKING_CREATED, BOOKING_RESCHEDULED, BOOKING_CANCELLED, BOOKING_PAID.
 * Stores calls so they show in Account › My calls, and gives the email its "call"
 * source label on a new booking. Newsletter only if the Cal ID booking form has a
 * yes/no question with the identifier "newsletter" and they ticked it; its label is
 * saved as the wording. The page comes from the embed's metadata[page].
 */
function validSignature(raw: string, sig: string) {
  const secret = process.env.CAL_WEBHOOK_SECRET;
  if (!secret || !sig) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig.trim());
  return a.length === b.length && timingSafeEqual(a, b);
}

type Payload = {
  triggerEvent?: string;
  payload?: {
    uid?: string;
    rescheduleUid?: string;
    title?: string;
    startTime?: string;
    endTime?: string;
    attendees?: { email?: string; name?: string }[];
    metadata?: Record<string, unknown>;
    location?: string;
    videoCallData?: { url?: string };
    responses?: Record<string, { label?: string; value?: unknown } | undefined>;
  };
};

export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 200_000 || !validSignature(raw, req.headers.get("x-cal-signature-256") || "")) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  let evt: Payload;
  try {
    evt = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const p = evt.payload;
  const who = p?.attendees?.[0];
  if (!p?.uid || !who?.email) return NextResponse.json({ ok: true, ignored: true });

  const status =
    evt.triggerEvent === "BOOKING_CANCELLED" ? "cancelled" : evt.triggerEvent === "BOOKING_RESCHEDULED" ? "rescheduled" : "booked";
  if (!["BOOKING_CREATED", "BOOKING_RESCHEDULED", "BOOKING_CANCELLED", "BOOKING_PAID"].includes(evt.triggerEvent || "")) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  // A reschedule creates a new uid; mark the old one so it isn't listed twice.
  if (status === "rescheduled" && p.rescheduleUid) {
    await q("update mb.calls set status = 'cancelled', updated_at = now() where uid = $1", [p.rescheduleUid]);
  }
  // The video link, for "Join" in the account page (Google Meet or Cal Video).
  const link = [p.metadata?.videoCallUrl, p.videoCallData?.url, p.location].find((v): v is string => typeof v === "string" && /^https:\/\//.test(v)) ?? null;
  await q(
    `insert into mb.calls (uid, email, name, title, start_at, end_at, status, join_url) values ($1, lower($2), $3, $4, $5, $6, $7, $8)
     on conflict (uid) do update set start_at = coalesce($5, mb.calls.start_at), end_at = coalesce($6, mb.calls.end_at),
       title = coalesce($4, mb.calls.title), status = $7, join_url = coalesce($8, mb.calls.join_url), updated_at = now()`,
    [p.uid, who.email.slice(0, 254), (who.name || "").slice(0, 80), (p.title || "").slice(0, 160), p.startTime ?? null, p.endTime ?? null, status === "rescheduled" ? "booked" : status, link ? link.slice(0, 500) : null],
  );
  if (evt.triggerEvent === "BOOKING_CREATED") {
    const tick = p.responses?.newsletter;
    const consent = tick?.value === true || tick?.value === "true" || (Array.isArray(tick?.value) && tick.value.length > 0);
    await remember({
      email: who.email.slice(0, 254),
      source: "call",
      consent,
      wording: typeof tick?.label === "string" ? tick.label.slice(0, 300) : null,
      page: typeof p.metadata?.page === "string" ? p.metadata.page : null,
      item: (p.title || "").slice(0, 160) || null,
      ref: p.uid,
    }).catch((e) => console.error("email label failed", p.uid, (e as Error).message));
  }
  return NextResponse.json({ ok: true });
}
