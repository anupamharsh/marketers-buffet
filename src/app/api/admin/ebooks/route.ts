import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { refreshSite } from "@/lib/server/content";
import { cleanEbook } from "@/lib/server/events";
import { cleanSlug, ValidationError } from "@/lib/server/validate";
import type { Ebook } from "@/content/events";

/* E-books in the dashboard (owner only: prices and files). */

export async function GET(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const rows = await q<{ slug: string; status: string; data: Ebook; sales: number; free: number }>(
    `select e.slug, e.status, e.data,
       (select count(*) from mb.order_items i join mb.orders o on o.id = i.order_id where i.kind = 'ebook' and i.slug = e.slug and o.status = 'paid')::int as sales,
       (select count(*) from mb.ebook_downloads d where d.slug = e.slug)::int as free
     from mb.ebooks e order by e.updated_at desc`,
  );
  return NextResponse.json({ ok: true, rows }, { headers: { "cache-control": "no-store" } });
}

/** { action: "save", slug, originalSlug?, status, data } | { action: "delete", slug } */
export async function POST(req: Request) {
  const r = await requireStaff(req, "admin");
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req, 100_000);
  if (!b) return error(400, "invalid", "Bad request");
  try {
    const slug = cleanSlug(b.slug);
    if (b.action === "delete") {
      const [t] = await q<{ n: number }>("select count(*)::int as n from mb.order_items where kind = 'ebook' and slug = $1", [slug]);
      if (t.n) throw new ValidationError("People bought this e-book. Unpublish it instead, so they can still download it.");
      await q("delete from mb.ebooks where slug = $1", [slug]);
    } else if (b.action === "save") {
      const original = typeof b.originalSlug === "string" && b.originalSlug ? cleanSlug(b.originalSlug) : null;
      const data = cleanEbook(slug, b.data);
      if (original && original !== slug) {
        const [t] = await q<{ n: number }>("select count(*)::int as n from mb.order_items where kind = 'ebook' and slug = $1", [original]);
        if (t.n) throw new ValidationError("People bought this e-book, so its address can't change.");
        await q("update mb.ebooks set slug = $2 where slug = $1", [original, slug]);
      }
      await q(
        `insert into mb.ebooks (slug, status, data, updated_by) values ($1,$2,$3,$4)
         on conflict (slug) do update set status = excluded.status, data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
        [slug, b.status === "published" ? "published" : "draft", JSON.stringify(data), r.staff.email],
      );
    } else return error(400, "invalid", "Bad request");
    refreshSite();
    return NextResponse.json({ ok: true, slug });
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    throw e;
  }
}
