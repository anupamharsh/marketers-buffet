import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";

const STATUSES = ["new", "shortlisted", "contacted", "confirmed", "declined"];

/* Host applications (owner only: they hold phone numbers). */
export async function GET(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const rows = await q("select id, email, data, status, note, created_at from mb.host_applications order by created_at desc limit 500");
  return NextResponse.json({ ok: true, rows }, { headers: { "cache-control": "no-store" } });
}

/** { id, status?, note? } */
export async function POST(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const b = await readJson<{ id?: unknown; status?: unknown; note?: unknown }>(req);
  const id = typeof b?.id === "string" && /^[0-9a-f-]{36}$/.test(b.id) ? b.id : null;
  if (!id) return error(400, "invalid", "Bad request");
  if (typeof b?.status === "string" && STATUSES.includes(b.status)) await q("update mb.host_applications set status = $2 where id = $1", [id, b.status]);
  if (typeof b?.note === "string") await q("update mb.host_applications set note = $2 where id = $1", [id, b.note.slice(0, 1000) || null]);
  return NextResponse.json({ ok: true });
}
