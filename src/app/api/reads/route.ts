import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { readJson } from "@/lib/server/security";
import { findItem } from "@/lib/server/content";
import { STICKER_PACKS } from "@/content/stickers";
import { READ_KINDS, type ReadKind } from "@/lib/server/for-you";
import type { Kind } from "@/content/types";

/**
 * Anonymous read counter for "most read in the last 28 days" (For you, no answers).
 * Stores only the day, the item and a number: no user, IP or cookie. The browser
 * sends each item at most once a day.
 */
export async function POST(req: Request) {
  // Local test runs share the live database: don't let them change the live counts.
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") || "")) return NextResponse.json({ ok: true, skipped: "local" });
  const b = await readJson<{ kind?: unknown; slug?: unknown }>(req, 1024);
  const kind = READ_KINDS.includes(b?.kind as ReadKind) ? (b!.kind as ReadKind) : null;
  const slug = typeof b?.slug === "string" ? b.slug.slice(0, 120) : "";
  if (!kind || !slug) return NextResponse.json({ ok: false }, { status: 400 });
  const exists = kind === "stickers" ? STICKER_PACKS.some((p) => p.slug === slug) : Boolean(await findItem(kind as Kind, slug));
  if (!exists) return NextResponse.json({ ok: false }, { status: 404 });
  await q("insert into mb.reads (kind, slug) values ($1,$2) on conflict (day, kind, slug) do update set n = mb.reads.n + 1", [kind, slug]);
  return NextResponse.json({ ok: true });
}
