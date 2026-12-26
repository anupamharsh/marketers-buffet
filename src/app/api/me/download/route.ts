import { NextResponse } from "next/server";
import { getUser } from "@/lib/server/auth";
import { error, readJson } from "@/lib/server/security";
import { getTemplate } from "@/lib/server/content";
import { getEbook, getMasterclass } from "@/lib/server/events";
import { linksFor, owns, type ItemKind } from "@/lib/server/shop";
import { STICKER_PACKS } from "@/content/stickers";
import { q } from "@/lib/server/db";

const KINDS: ItemKind[] = ["template", "sticker_pack", "masterclass", "ebook"];

/**
 * Re-download anything you own (paid) or a free template or e-book. Body: { slug, kind? }.
 * kind defaults to "template" so older account pages keep working.
 */
export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<{ slug?: unknown; kind?: unknown }>(req);
  const slug = typeof b?.slug === "string" ? b.slug : "";
  const kind: ItemKind = KINDS.includes(b?.kind as ItemKind) ? (b!.kind as ItemKind) : "template";
  if (kind === "sticker_pack") {
    if (!STICKER_PACKS.some((p) => p.slug === slug)) return error(404, "not_found", "Sticker pack not found.");
    if (!(await owns({ kind, slug }, user))) return error(403, "not_owned", "Buy the pack first, then it's yours to download any time.");
  } else if (kind === "masterclass") {
    if (!(await getMasterclass(slug))) return error(404, "not_found", "Masterclass not found.");
    if (!(await owns({ kind, slug }, user))) return error(403, "not_owned", "This is for ticket holders.");
  } else if (kind === "ebook") {
    const e = await getEbook(slug);
    if (!e) return error(404, "not_found", "E-book not found.");
    const free = e.price === null && (await q("select 1 from mb.ebook_downloads where slug = $1 and (user_id = $2 or lower(email) = lower($3)) limit 1", [slug, user.id, user.email ?? ""])).length > 0;
    if (!free && !(await owns({ kind, slug }, user))) return error(403, "not_owned", "Buy it first, then it's yours to download any time.");
  } else {
    const t = await getTemplate(slug);
    if (!t) return error(404, "not_found", "Template not found.");
    if (t.price !== null && !(await owns({ kind, slug }, user))) return error(403, "not_owned", "Buy it first, then it's yours to re-download any time.");
  }
  const links = await linksFor([{ kind, slug }], user.email);
  if (!links.length) return error(404, "no_file", kind === "masterclass" ? "The slides aren't up yet." : "The file isn't ready yet. Try again later.");
  return NextResponse.json({ ok: true, links });
}
