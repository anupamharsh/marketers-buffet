import { NextResponse } from "next/server";
import { getUser } from "@/lib/server/auth";
import { error, readJson } from "@/lib/server/security";
import { getTemplate } from "@/lib/server/content";
import { linksFor, owns, type ItemKind } from "@/lib/server/shop";
import { STICKER_PACKS } from "@/content/stickers";

/**
 * Re-download anything you own (paid) or a free template. Body: { slug, kind? }.
 * kind defaults to "template" so older account pages keep working.
 */
export async function POST(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const b = await readJson<{ slug?: unknown; kind?: unknown }>(req);
  const slug = typeof b?.slug === "string" ? b.slug : "";
  const kind: ItemKind = b?.kind === "sticker_pack" ? "sticker_pack" : "template";
  if (kind === "sticker_pack") {
    if (!STICKER_PACKS.some((p) => p.slug === slug)) return error(404, "not_found", "Sticker pack not found.");
    if (!(await owns({ kind, slug }, user))) return error(403, "not_owned", "Buy the pack first, then it's yours to download any time.");
  } else {
    const t = await getTemplate(slug);
    if (!t) return error(404, "not_found", "Template not found.");
    if (t.price !== null && !(await owns({ kind, slug }, user))) return error(403, "not_owned", "Buy it first, then it's yours to re-download any time.");
  }
  return NextResponse.json({ ok: true, links: await linksFor([{ kind, slug }]) });
}
