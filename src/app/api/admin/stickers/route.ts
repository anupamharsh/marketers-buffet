import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { ValidationError } from "@/lib/server/validate";
import { signedUpload, MEDIA_BUCKET } from "@/lib/server/storage";
import { getAiEdgeList, getAutomations, getPosts, getTemplates } from "@/lib/server/content";
import { adminList, binSticker, cleanRule, createSticker, deleteRule, isStickerType, listRules, replaceSticker, restoreVersion, saveRule, stickerKey, updateSticker } from "@/lib/server/stickers";
import { blocksToDoc, type Doc } from "@/content/doc";
import { STICKER_MAX } from "@/content/sticker-lib";

/** GET: the library (?bin=1 for the bin) and the rules. */
export async function GET(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const bin = new URL(req.url).searchParams.get("bin") === "1";
  const [stickers, rules] = await Promise.all([adminList(bin), listRules()]);
  return NextResponse.json({ ok: true, role: r.staff.role, stickers, rules }, { headers: { "cache-control": "no-store" } });
}

const OWNER = new Set(["replace", "version", "delete", "restore", "rule-save", "rule-delete"]);

/**
 * { action, … }
 *   sign { name, type, size }          signed upload link (PNG, WebP, GIF; SVG goes as text)
 *   create { key | svg, name, words, tags, w, h }
 *   update { id, name, words, tags }
 *   replace { id, key | svg, w, h }    owner      version { id, at }   owner
 *   delete { id } / restore { id }     owner      (bin, 30 days)
 *   rule-save { … } / rule-delete { id } owner   rule-count { … } how many posts it would change
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<Record<string, unknown>>(req, 2_300_000);
  if (!b || typeof b.action !== "string") return error(400, "invalid", "Bad request");
  if (OWNER.has(b.action) && r.staff.role !== "admin") return error(403, "owner_only", "Only the owner can do that. Ask them.");
  const id = typeof b.id === "string" ? b.id : "";
  try {
    switch (b.action) {
      case "sign": {
        const type = String(b.type || "");
        if (!isStickerType(type) || type === "image/svg+xml") return error(422, "type", "Use a PNG, WebP or GIF (SVGs are sent as text).");
        if (Number(b.size) > STICKER_MAX) return error(422, "size", "Stickers can be up to 2 MB.");
        const key = stickerKey(String(b.name || "sticker"), type);
        return NextResponse.json({ ok: true, key, uploadUrl: await signedUpload(MEDIA_BUCKET(), key, type) });
      }
      case "create":
        return NextResponse.json({ ok: true, id: await createSticker(b, r.staff.email) });
      case "update":
        await updateSticker(id, b);
        break;
      case "replace":
        await replaceSticker(id, b);
        break;
      case "version":
        await restoreVersion(id, String(b.at || ""));
        break;
      case "delete":
        await binSticker(id);
        break;
      case "restore":
        await binSticker(id, true);
        break;
      case "rule-save":
        await saveRule(b, r.staff.email);
        break;
      case "rule-delete":
        await deleteRule(id);
        break;
      case "rule-count":
        return NextResponse.json({ ok: true, count: await ruleCount(b) });
      default:
        return error(400, "invalid", "Bad request");
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ValidationError) return error(422, "invalid", e.message);
    console.error("sticker action failed", e);
    return error(500, "server", "That didn't work. Try again.");
  }
}

/** How many live posts a rule would change (opted-out and too-short posts don't count). */
async function ruleCount(b: Record<string, unknown>) {
  const rule = cleanRule({ ...b, sticker_id: "x" });
  const list = rule.kind === "blog" ? await getPosts() : rule.kind === "automations" ? await getAutomations() : rule.kind === "ai-edge" ? await getAiEdgeList() : await getTemplates();
  let n = 0;
  for (const it of list as unknown as Record<string, unknown>[]) {
    const cat = (it.tag ?? it.type) as string | undefined;
    if (rule.category && rule.category !== cat) continue;
    if (rule.slugs && !rule.slugs.includes(String(it.slug))) continue;
    if (it.noRules) continue;
    const doc = (it.doc as Doc | undefined) ?? (Array.isArray(it.body) ? blocksToDoc(it.body as never) : null);
    if (!doc) continue;
    if (rule.place === "end") n++;
    else if (rule.place === "quote") n += doc.content.some((x) => x.type === "blockquote") ? 1 : 0;
    else n += doc.content.filter((x) => x.type === "paragraph" && x.content?.some((c) => c.text?.trim())).length >= Number(rule.place.slice(2)) ? 1 : 0;
  }
  return n;
}
