import { NextResponse } from "next/server";
import { readJson } from "@/lib/server/security";
import { countStickers } from "@/lib/server/stickers";

/** Sticker views and link taps (counts only). Body: { v: [ids], t: [ids] } */
export async function POST(req: Request) {
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") || "")) return NextResponse.json({ ok: true });
  const b = await readJson<{ v?: unknown; t?: unknown }>(req, 4000);
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
  await countStickers(list(b?.v), list(b?.t)).catch(() => {});
  return NextResponse.json({ ok: true });
}
