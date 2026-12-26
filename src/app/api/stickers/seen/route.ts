import { NextResponse } from "next/server";
import { readJson } from "@/lib/server/security";
import { countStickers } from "@/lib/server/stickers";
import { q } from "@/lib/server/db";

/** Sticker views and link taps (counts only). Body: { v: [ids], t: [ids] } */
export async function POST(req: Request) {
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") || "")) return NextResponse.json({ ok: true });
  const b = await readJson<{ v?: unknown; t?: unknown; page?: unknown; pos?: unknown }>(req, 6000);
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
  await countStickers(list(b?.v), list(b?.t)).catch(() => {});
  // First time a sticker is seen on a page: where it sits, and since when.
  const page = typeof b?.page === "string" && /^\/(blog|automations|ai-in-marketing|templates)\/[a-z0-9-]{1,90}$/.test(b.page) ? b.page : null;
  if (page && b?.pos && typeof b.pos === "object") {
    for (const [id, p] of Object.entries(b.pos as Record<string, unknown>).slice(0, 10)) {
      const pos = Number(p);
      if (/^[\w-]{1,60}$/.test(id) && pos >= 0 && pos <= 1) await q("insert into mb.sticker_spots (sticker_id, page, pos) values ($1,$2,$3) on conflict do nothing", [id, page, pos]).catch(() => {});
    }
  }
  return NextResponse.json({ ok: true });
}
