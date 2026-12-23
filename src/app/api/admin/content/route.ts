import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { adminGet, adminList, deleteItem, KINDS, saveItem } from "@/lib/server/content";
import { ValidationError } from "@/lib/server/validate";
import type { Kind } from "@/content/types";

const kindOf = (v: unknown): Kind | null => (typeof v === "string" && (KINDS as string[]).includes(v) ? (v as Kind) : null);
const BIG = 400_000; // a long article with many blocks is still well under this

/** List (?kind=) or fetch one (?kind=&slug=). Includes drafts. */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const u = new URL(req.url);
  const kind = kindOf(u.searchParams.get("kind"));
  if (!kind) return error(400, "invalid", "Bad request");
  const slug = u.searchParams.get("slug");
  if (slug) {
    const one = await adminGet(kind, slug);
    return one ? NextResponse.json({ ok: true, ...one }, { headers: { "cache-control": "no-store" } }) : error(404, "not_found", "Not found.");
  }
  return NextResponse.json({ ok: true, ...(await adminList(kind)) }, { headers: { "cache-control": "no-store" } });
}

/** Create or update. Body: { kind, slug, originalSlug?, status, publishAt?, data } */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req, BIG);
  const kind = kindOf(b?.kind);
  if (!b || !kind) return error(400, "invalid", "That was too large or not valid. Remove some images or blocks and try again.");
  try {
    const out = await saveItem(kind, { slug: String(b.slug ?? ""), originalSlug: typeof b.originalSlug === "string" ? b.originalSlug : null, status: String(b.status ?? "draft"), publishAt: typeof b.publishAt === "string" ? b.publishAt : null, data: b.data }, r.staff.email);
    return NextResponse.json({ ok: true, ...out });
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    console.error("admin content save failed:", e);
    return error(500, "server", "Couldn't save. Try again in a moment.");
  }
}

export async function DELETE(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ kind?: unknown; slug?: unknown }>(req);
  const kind = kindOf(b?.kind);
  if (!b || !kind || typeof b.slug !== "string") return error(400, "invalid", "Bad request");
  try {
    await deleteItem(kind, b.slug, r.staff.email);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    return error(500, "server", "Couldn't delete. Try again in a moment.");
  }
}
