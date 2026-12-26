import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { clean, deviceId, error, ipHash, readJson } from "@/lib/server/security";
import { findItem } from "@/lib/server/content";
import type { Kind } from "@/content/types";

/**
 * "Did this help?" { kind, slug, yes, note? }. One answer per browser and piece: a second
 * call (the optional line) updates it. No names are kept.
 */
export async function POST(req: Request) {
  const b = await readJson<{ kind?: unknown; slug?: unknown; yes?: unknown; note?: unknown }>(req);
  const kind = typeof b?.kind === "string" ? (b.kind as Kind) : null;
  const slug = typeof b?.slug === "string" ? b.slug : "";
  if (!kind || !slug || typeof b?.yes !== "boolean" || !(await findItem(kind, slug))) return error(400, "invalid", "Bad request");
  const voter = deviceId(req) ?? ipHash(req);
  const note = clean(b.note, 300) || null;
  await q(
    `insert into mb.helpful (kind, slug, yes, note, voter) values ($1,$2,$3,$4,$5)
     on conflict (kind, slug, voter) do update set yes = excluded.yes, note = coalesce(excluded.note, mb.helpful.note), created_at = now()`,
    [kind, slug, b.yes, note, voter],
  );
  return NextResponse.json({ ok: true });
}
