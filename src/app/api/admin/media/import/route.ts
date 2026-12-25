import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { FetchBlocked, safeFetch } from "@/lib/server/safe-fetch";
import { MAX_IMAGE, sniff, storeMedia } from "@/lib/server/images";

/**
 * Copies a picture from a paste (Google Docs, Notion, ChatGPT...) into the site's own
 * storage, so the page doesn't depend on someone else's link. Body: { url, alt? }
 * Only https, only public addresses, JPG, PNG or WebP up to 8 MB (checked from the bytes).
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ url?: unknown; alt?: unknown }>(req);
  const link = typeof b?.url === "string" ? b.url.trim() : "";
  if (!/^https:\/\//i.test(link) || link.length > 4000) return error(422, "invalid", "Only pictures from https links can be copied.");
  try {
    const res = await safeFetch(link, { maxBytes: MAX_IMAGE, timeoutMs: 12_000 });
    if (res.status !== 200) return error(422, "fetch", `That picture didn't load (${res.status}).`);
    const mime = sniff(res.body);
    if (!mime) return error(422, "type", "That link isn't a JPG, PNG or WebP picture.");
    const name = decodeURIComponent(new URL(res.url).pathname.split("/").pop() || "pasted-picture").slice(0, 60) || "pasted-picture";
    const media = await storeMedia(res.body, mime, name, r.staff.email, null, typeof b?.alt === "string" ? b.alt : null);
    return NextResponse.json({ ok: true, media });
  } catch (e) {
    if (e instanceof FetchBlocked || (e as { code?: string }).code === "EBLOCKED") return error(422, "blocked", "That picture can't be copied. Save it and upload it instead.");
    console.warn("picture copy failed:", (e as Error).message);
    return error(502, "fetch", "That picture didn't load. Save it and upload it instead.");
  }
}
