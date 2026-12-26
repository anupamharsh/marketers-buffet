import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { emailCommentReply } from "@/lib/server/replies";

/** Comment moderation: admins and editors (see lib/server/roles.ts). */
const admin = async (req: Request) => {
  const r = await requireStaff(req);
  return "staff" in r ? r.staff : null;
};

const STATUSES = new Set(["pending", "approved", "rejected"]);
const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(req: Request) {
  if (!(await admin(req))) return error(403, "forbidden", "Not allowed.");
  const status = new URL(req.url).searchParams.get("status") || "pending";
  if (!STATUSES.has(status)) return error(400, "invalid", "Bad request");
  const rows = await q(
    `select id, kind, slug, name, position, company, body, status, reply, created_at from mb.comments
     where status = $1 order by created_at ${status === "pending" ? "asc" : "desc"} limit 200`,
    [status],
  );
  return NextResponse.json({ ok: true, comments: rows }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  if (!(await admin(req))) return error(403, "forbidden", "Not allowed.");
  const b = await readJson<{ id?: unknown; action?: unknown; reply?: unknown }>(req);
  const id = typeof b?.id === "string" && UUID.test(b.id) ? b.id : null;
  const action = typeof b?.action === "string" ? b.action : "";
  if (!id) return error(400, "invalid", "Bad request");
  switch (action) {
    case "reply": {
      // Shown under the comment on the site, and in the person's account.
      const reply = typeof b?.reply === "string" ? b.reply.trim().slice(0, 2000) : "";
      await q("update mb.comments set reply = $2, reply_at = case when $2 is null then null else now() end where id = $1", [id, reply || null]);
      // One email to the person (signed-in commenters only). A failure never blocks the reply.
      if (reply) await emailCommentReply(id).catch(() => false);
      break;
    }
    case "approve":
      await q("update mb.comments set status = 'approved' where id = $1", [id]);
      break;
    case "reject":
      await q("update mb.comments set status = 'rejected' where id = $1", [id]);
      break;
    case "delete":
      await q("delete from mb.comments where id = $1", [id]);
      break;
    case "block": {
      // Blocks the commenter's IP hash from all forms, and rejects all their pending comments.
      const rows = await q<{ ip_hash: string | null }>("select ip_hash from mb.comments where id = $1", [id]);
      const ip = rows[0]?.ip_hash;
      if (ip) {
        await q("insert into mb.blocked (key, reason) values ($1, 'comment spam') on conflict do nothing", [`ip:${ip}`]);
        await q("update mb.comments set status = 'rejected' where ip_hash = $1 and status = 'pending'", [ip]);
      }
      await q("update mb.comments set status = 'rejected' where id = $1", [id]);
      break;
    }
    default:
      return error(400, "invalid", "Bad request");
  }
  return NextResponse.json({ ok: true });
}
