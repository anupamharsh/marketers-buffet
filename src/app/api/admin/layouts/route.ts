import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { q } from "@/lib/server/db";
import { error, readJson } from "@/lib/server/security";
import { cleanLay, type OwnPattern } from "@/content/arrange";

/* Layouts Harsh saved himself (Arrange view, Ready layouts, "Save my own layout"). */

const TYPES = new Set(["heading", "picture", "sticker", "textbox", "text", "space", "box"]);

export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const rows = await q<{ id: string; name: string; pattern: OwnPattern; created_at: string }>("select id, name, pattern, created_at from mb.doc_layouts order by created_at desc limit 100");
  return NextResponse.json({ ok: true, layouts: rows }, { headers: { "cache-control": "no-store" } });
}

/** { action: "save", name, pattern } or { action: "delete", id } */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req, 200_000);
  if (!b) return error(400, "invalid", "Bad request");
  if (b.action === "delete") {
    if (typeof b.id !== "string" || !/^[0-9a-f-]{36}$/.test(b.id)) return error(400, "invalid", "Bad request");
    await q("delete from mb.doc_layouts where id = $1", [b.id]);
    return NextResponse.json({ ok: true });
  }
  if (b.action !== "save") return error(400, "invalid", "Bad request");
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 60) : "";
  if (!name) return error(400, "invalid", "Give the layout a name.");
  const raw = (b.pattern as { items?: unknown })?.items;
  if (!Array.isArray(raw) || !raw.length) return error(400, "invalid", "Nothing to save yet.");
  const items = raw.slice(0, 400).map((it) => {
    const o = (it ?? {}) as Record<string, unknown>;
    return { t: typeof o.t === "string" && TYPES.has(o.t) ? o.t : "box", lay: cleanLay(o.lay) ?? {} };
  });
  const [row] = await q<{ id: string }>("insert into mb.doc_layouts (name, pattern, created_by) values ($1, $2, $3) returning id", [name, JSON.stringify({ items }), r.staff.email]);
  return NextResponse.json({ ok: true, id: row.id });
}
