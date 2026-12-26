import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { readJson } from "@/lib/server/security";
import { findItem } from "@/lib/server/content";
import type { Kind } from "@/content/types";

const KINDS: Kind[] = ["blog", "automations", "ai-edge", "templates"];

/**
 * How far down a page a reader got, once a day per browser: { kind, slug, b: 0-10 (tenths), real }.
 * `real`: 60% or more and 30 seconds (a "real read"). Counts only; no user, IP or cookie.
 */
export async function POST(req: Request) {
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") || "")) return NextResponse.json({ ok: true, skipped: "local" });
  const b = await readJson<{ kind?: unknown; slug?: unknown; b?: unknown; real?: unknown }>(req, 1024);
  const kind = KINDS.includes(b?.kind as Kind) ? (b!.kind as Kind) : null;
  const slug = typeof b?.slug === "string" ? b.slug.slice(0, 120) : "";
  const bucket = Math.round(Number(b?.b));
  if (!kind || !slug || !(bucket >= 0 && bucket <= 10) || !(await findItem(kind, slug))) return NextResponse.json({ ok: false }, { status: 400 });
  const add = (n: number) => q("insert into mb.scroll (kind, slug, bucket) values ($1,$2,$3) on conflict (day, kind, slug, bucket) do update set n = mb.scroll.n + 1", [kind, slug, n]);
  await add(bucket);
  if (b?.real === true && bucket >= 6) await add(11);
  return NextResponse.json({ ok: true });
}
