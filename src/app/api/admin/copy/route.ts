import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { adminCopy, saveCopy } from "@/lib/server/content";
import { ValidationError } from "@/lib/server/validate";

/** Editable site text (see src/content/copy.ts). */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  return NextResponse.json({ ok: true, values: await adminCopy() }, { headers: { "cache-control": "no-store" } });
}

export async function PUT(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ values?: unknown }>(req, 200_000);
  if (!b) return error(400, "invalid", "Bad request");
  try {
    const n = await saveCopy(b.values, r.staff.email);
    return NextResponse.json({ ok: true, saved: n });
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    return error(500, "server", "Couldn't save. Try again in a moment.");
  }
}
