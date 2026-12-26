import { NextResponse } from "next/server";
import { error } from "@/lib/server/security";
import { draftByToken } from "@/lib/server/pages";

/** The draft behind a private share link (?token=). Anyone with the link can see it. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  const d = await draftByToken(token).catch(() => null);
  if (!d) return error(404, "not_found", "That link has expired.");
  return NextResponse.json({ ok: true, ...d }, { headers: { "cache-control": "private, no-store", "x-robots-tag": "noindex" } });
}
