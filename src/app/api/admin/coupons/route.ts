import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { cleanCode, cleanCoupon } from "@/lib/server/coupons";
import { ValidationError } from "@/lib/server/validate";

/* Coupon codes (owner only). */

export async function GET(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const rows = await q(
    `select c.*, (select count(*) from mb.orders o where o.coupon = c.code and o.status = 'paid')::int as paid_orders,
       (select coalesce(sum(o.discount), 0) from mb.orders o where o.coupon = c.code and o.status = 'paid')::int as given
     from mb.coupons c order by c.created_at desc`,
  );
  return NextResponse.json({ ok: true, rows }, { headers: { "cache-control": "no-store" } });
}

/** { action: "save", code, kind, value, starts_at?, expires_at?, max_uses?, per_user?, products?, members_only?, active?, note? } | { action: "delete", code } */
export async function POST(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req);
  if (!b) return error(400, "invalid", "Bad request");
  try {
    if (b.action === "delete") {
      await q("delete from mb.coupons where code = $1", [cleanCode(b.code)]);
      return NextResponse.json({ ok: true });
    }
    const c = cleanCoupon(b);
    await q(
      `insert into mb.coupons (code, kind, value, starts_at, expires_at, max_uses, per_user, products, members_only, active, note, created_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       on conflict (code) do update set kind = excluded.kind, value = excluded.value, starts_at = excluded.starts_at, expires_at = excluded.expires_at,
         max_uses = excluded.max_uses, per_user = excluded.per_user, products = excluded.products, members_only = excluded.members_only, active = excluded.active, note = excluded.note`,
      [c.code, c.kind, c.value, c.starts_at, c.expires_at, c.max_uses, c.per_user, c.products, c.members_only, c.active, c.note, r.staff.email],
    );
    return NextResponse.json({ ok: true, code: c.code });
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    throw e;
  }
}
