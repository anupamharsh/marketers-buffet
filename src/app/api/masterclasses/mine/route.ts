import { NextResponse } from "next/server";
import { getUser } from "@/lib/server/auth";
import { error } from "@/lib/server/security";
import { getMasterclass, hasTicket } from "@/lib/server/events";
import { endOf, JOIN_EARLY_MIN } from "@/content/events";

/** GET ?slug=  Does this account hold a seat, and (15 minutes before until the end) the join link. */
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const m = await getMasterclass(slug);
  if (!m) return error(404, "not_found", "Masterclass not found.");
  const ticket = await hasTicket(slug, user);
  const now = Date.now();
  const open = ticket && m.meeting && now >= Date.parse(m.startsAt) - JOIN_EARLY_MIN * 60_000 && now < endOf(m);
  return NextResponse.json({ ok: true, ticket, join: open ? m.meeting : null }, { headers: { "cache-control": "no-store" } });
}
