import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { q } from "@/lib/server/db";
import { error, isEmail, readJson } from "@/lib/server/security";
import { answerToken } from "@/lib/server/people";

/** The optional question after signing up: "What do you work on?" Body: { email, token, answer } */
export async function POST(req: Request) {
  const b = await readJson<{ email?: unknown; token?: unknown; answer?: unknown }>(req);
  if (!b || !isEmail(b.email) || typeof b.token !== "string") return error(400, "invalid", "Bad request");
  const email = b.email.trim().toLowerCase();
  const want = Buffer.from(answerToken(email));
  const got = Buffer.from(b.token);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return error(403, "invalid", "Bad request");
  const answer = typeof b.answer === "string" ? b.answer.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  if (!answer) return error(422, "empty", "Pick one or write a few words.");
  await q("update mb.people set works_on = $2, updated_at = now() where email = $1", [email, answer]);
  return NextResponse.json({ ok: true });
}
