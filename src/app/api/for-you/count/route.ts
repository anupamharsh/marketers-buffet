import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { readJson } from "@/lib/server/security";
import { cleanAnswers } from "@/content/for-you";

/**
 * Answers in groups, for the dashboard: adds 1 to today's count of each chosen
 * answer. Nothing that identifies the visitor is stored, and the free-text line
 * is never sent here (only whether one was given).
 */
export async function POST(req: Request) {
  // Local test runs share the live database: don't let them change the live counts.
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") || "")) return NextResponse.json({ ok: true, skipped: "local" });
  const b = await readJson<{ answers?: unknown }>(req, 2048);
  const a = cleanAnswers(b?.answers);
  if (!a) return NextResponse.json({ ok: false }, { status: 400 });
  const rows: [string, string][] = [];
  if (a.skipped) rows.push(["skipped", "all"]);
  if (a.stage) rows.push(["stage", a.stage]);
  for (const t of a.topics) rows.push(["topic", t]);
  if (a.goal) rows.push(["goal", a.goal]);
  if (a.time) rows.push(["time", String(a.time)]);
  if (a.stuck) rows.push(["stuck", "given"]);
  for (const [question, answer] of rows) {
    await q("insert into mb.for_you_counts (question, answer) values ($1,$2) on conflict (day, question, answer) do update set n = mb.for_you_counts.n + 1", [question, answer]);
  }
  return NextResponse.json({ ok: true });
}
