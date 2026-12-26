import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { ValidationError } from "@/lib/server/validate";
import { adminGetPage, discardPageDraft, PAGE_KEYS, pageToken, pageVersion, pageVersions, publishPage, saveDraft } from "@/lib/server/pages";
import type { PageKey } from "@/content/page-layout";

const keyOf = (v: unknown): PageKey | "site" | null => (v === "site" || PAGE_KEYS.includes(v as PageKey) ? (v as PageKey | "site") : null);
const noStore = { headers: { "cache-control": "no-store" } };

/** GET ?key=   the page's live and draft versions; &versions=1 its history; &version=<id> one version. */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const u = new URL(req.url);
  const key = keyOf(u.searchParams.get("key"));
  if (!key) return error(400, "invalid", "Bad request");
  if (u.searchParams.get("versions")) return NextResponse.json({ ok: true, versions: await pageVersions(key) }, noStore);
  const v = u.searchParams.get("version");
  if (v) {
    const data = await pageVersion(key, v);
    return data ? NextResponse.json({ ok: true, data }, noStore) : error(404, "not_found", "That version is gone.");
  }
  return NextResponse.json({ ok: true, role: r.staff.role, ...(await adminGetPage(key)) }, noStore);
}

/**
 * { action: "draft" | "publish" | "discard" | "preview", key, data?, renew? }
 * Editors can prepare drafts; only the owner (admin) can publish.
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ action?: unknown; key?: unknown; data?: unknown; renew?: unknown }>(req, 600_000);
  const key = keyOf(b?.key);
  if (!b || !key) return error(400, "invalid", "Bad request");
  try {
    switch (b.action) {
      case "draft":
        await saveDraft(key, b.data, r.staff.email);
        return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
      case "publish":
        if (r.staff.role !== "admin") return error(403, "owner_only", "Only the owner can publish. Your draft is saved; ask them to publish it.");
        await publishPage(key, b.data, r.staff.email);
        return NextResponse.json({ ok: true });
      case "discard":
        await discardPageDraft(key);
        return NextResponse.json({ ok: true });
      case "preview":
        return NextResponse.json({ ok: true, token: await pageToken(key, b.renew === true) });
      default:
        return error(400, "invalid", "Bad request");
    }
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    console.error("page save failed", e);
    return error(500, "server", "Couldn't save. Try again in a moment.");
  }
}
