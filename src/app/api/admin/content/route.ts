import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { adminGet, adminList, deleteItem, discardDraft, getVersion, KINDS, listVersions, nameVersion, previewToken, saveDraft, saveItem } from "@/lib/server/content";
import { ValidationError } from "@/lib/server/validate";
import type { Kind } from "@/content/types";

const kindOf = (v: unknown): Kind | null => (typeof v === "string" && (KINDS as string[]).includes(v) ? (v as Kind) : null);
// A long article pasted from Google Docs, with tables, is still well under this.
const BIG = 1_500_000;
const noStore = { headers: { "cache-control": "no-store" } };

/**
 * GET ?kind=                       the list (with drafts)
 * GET ?kind=&slug=                 one item: working copy, live copy, saved time
 * GET ?kind=&slug=&versions=1      its history (90 days)
 * GET ?kind=&version=<id>          one version's content
 */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const u = new URL(req.url);
  const kind = kindOf(u.searchParams.get("kind"));
  if (!kind) return error(400, "invalid", "Bad request");
  const version = u.searchParams.get("version");
  if (version) {
    const v = await getVersion(kind, version);
    return v ? NextResponse.json({ ok: true, ...v }, noStore) : error(404, "not_found", "That version is gone.");
  }
  const slug = u.searchParams.get("slug");
  if (slug && u.searchParams.get("versions")) return NextResponse.json({ ok: true, versions: await listVersions(kind, slug) }, noStore);
  if (slug) {
    const one = await adminGet(kind, slug);
    return one ? NextResponse.json({ ok: true, ...one }, noStore) : error(404, "not_found", "Not found.");
  }
  return NextResponse.json({ ok: true, ...(await adminList(kind)) }, noStore);
}

/**
 * Body: { action, kind, slug, originalSlug?, data?, status?, publishAt?, name?, renew? }
 *   action "draft"    autosave (live pages keep showing the published version)
 *   action "publish"  publish / update the live page / unpublish (status) / schedule (publishAt)
 *   action "discard"  throw away the waiting changes of a live page
 *   action "name"     name the current version in the history
 *   action "preview"  the private preview link (renew: true makes a new one)
 * Without an action: the older save (same as "publish").
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req, BIG);
  const kind = kindOf(b?.kind);
  if (!b || !kind) return error(400, "invalid", "That was too large or not valid. Remove some pictures or text and try again.");
  const slug = String(b.slug ?? "");
  const originalSlug = typeof b.originalSlug === "string" ? b.originalSlug : null;
  const by = r.staff.email;
  try {
    switch (b.action) {
      case "draft": {
        const out = await saveDraft(kind, { slug, originalSlug, data: b.data, reason: b.reason === "restore" ? "restore" : "autosave" }, by);
        return NextResponse.json({ ok: true, ...out, savedAt: new Date().toISOString() });
      }
      case "discard":
        await discardDraft(kind, slug);
        return NextResponse.json({ ok: true });
      case "name":
        await nameVersion(kind, slug, String(b.name ?? ""), by);
        return NextResponse.json({ ok: true });
      case "preview":
        return NextResponse.json({ ok: true, token: await previewToken(kind, slug, b.renew === true) });
      default: {
        const out = await saveItem(kind, { slug, originalSlug, status: String(b.status ?? "draft"), publishAt: typeof b.publishAt === "string" ? b.publishAt : null, data: b.data }, by);
        return NextResponse.json({ ok: true, ...out, savedAt: new Date().toISOString() });
      }
    }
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
