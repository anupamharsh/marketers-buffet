import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { cleanHref } from "@/lib/server/doc-clean";
import { emailRequestDone } from "@/lib/server/replies";

const STATUSES = ["pending", "open", "planned", "done", "rejected"];

/** Requests from the request boxes, by status, most votes first. */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const s = new URL(req.url).searchParams.get("status") || "pending";
  const status = STATUSES.includes(s) ? s : "pending";
  const rows = await q("select id, kind, body, name, status, link, votes, created_at from mb.requests where status = $1 order by votes desc, created_at desc limit 300", [status]);
  return NextResponse.json({ ok: true, requests: rows }, { headers: { "cache-control": "no-store" } });
}

/** { id, action: "open" | "planned" | "done" | "rejected" | "delete", link? } */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ id?: unknown; action?: unknown; link?: unknown }>(req);
  const id = typeof b?.id === "string" && /^[0-9a-f-]{36}$/i.test(b.id) ? b.id : null;
  if (!b || !id) return error(400, "invalid", "Bad request");
  if (b.action === "delete") await q("delete from mb.requests where id = $1", [id]);
  else if (typeof b.action === "string" && STATUSES.includes(b.action)) {
    const link = b.action === "done" ? cleanHref(b.link) : null;
    if (b.action === "done" && b.link && !link) return error(422, "link", "That link isn't valid. Use /blog/... or https://...");
    await q("update mb.requests set status = $2, link = coalesce($3, link), updated_at = now() where id = $1", [id, b.action, link]);
    if (b.action === "done") await emailRequestDone(id).catch(() => false);
  } else return error(400, "invalid", "Bad request");
  return NextResponse.json({ ok: true });
}
