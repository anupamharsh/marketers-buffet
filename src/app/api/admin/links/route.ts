import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/server/roles";
import { error, readJson } from "@/lib/server/security";
import { FetchBlocked, safeFetch } from "@/lib/server/safe-fetch";
import { getAiEdgeList, getAutomations, getPosts, getTemplates } from "@/lib/server/content";
import { STICKER_PACKS } from "@/content/stickers";

/** Pages on the site that aren't items. */
const PAGES = ["/", "/blog", "/automations", "/ai-in-marketing", "/templates", "/masterclasses", "/masterclasses/host", "/masterclasses/ebooks", "/stickers", "/newsletter", "/book-a-call", "/about", "/privacy", "/terms", "/refunds", "/cookies", "/signin", "/account"];

type Result = { href: string; ok: boolean; why?: string };

/**
 * Before-publishing check: which links in a page don't open. Body: { links: string[] } (up to 40).
 * Site links are checked against the live pages; outside links are opened (https only,
 * public addresses only). "Couldn't check" is not counted as broken.
 */
export async function POST(req: Request) {
  const r = await requireStaff(req);
  if ("res" in r) return r.res;
  const b = await readJson<{ links?: unknown }>(req, 64_000);
  const links = [...new Set((Array.isArray(b?.links) ? b.links : []).filter((l): l is string => typeof l === "string" && l.length < 1000))].slice(0, 40);
  if (!links.length) return NextResponse.json({ ok: true, results: [] });

  const [posts, autos, ai, tpl] = await Promise.all([getPosts(), getAutomations(), getAiEdgeList(), getTemplates()]);
  const known = new Set([
    ...PAGES,
    ...posts.map((x) => `/blog/${x.slug}`),
    ...autos.map((x) => `/automations/${x.slug}`),
    ...ai.map((x) => `/ai-in-marketing/${x.slug}`),
    ...tpl.map((x) => `/templates/${x.slug}`),
    ...STICKER_PACKS.map((p) => `/stickers/${p.slug}`),
  ]);

  const one = async (href: string): Promise<Result> => {
    if (href.startsWith("#") || href.startsWith("mailto:")) return { href, ok: true };
    if (href.startsWith("/")) {
      const path = href.split(/[?#]/)[0].replace(/\/$/, "") || "/";
      if (/\.[a-z0-9]{2,5}$/i.test(path)) return { href, ok: true };
      return known.has(path) ? { href, ok: true } : { href, ok: false, why: "No live page at this address." };
    }
    if (!/^https:\/\//i.test(href)) return { href, ok: false, why: "Links must start with https://" };
    try {
      let res = await safeFetch(href, { method: "HEAD", timeoutMs: 7000 });
      if ([403, 405, 501].includes(res.status)) res = await safeFetch(href, { maxBytes: 1_500_000, timeoutMs: 8000 });
      if (res.status >= 400 && ![401, 403, 429].includes(res.status)) return { href, ok: false, why: `The page answers "${res.status}".` };
      return { href, ok: true };
    } catch (e) {
      if (e instanceof FetchBlocked && e.message === "too_large") return { href, ok: true };
      const code = (e as { code?: string }).code;
      if (code === "ENOTFOUND") return { href, ok: false, why: "That website doesn't exist." };
      if (e instanceof FetchBlocked || code === "EBLOCKED") return { href, ok: true, why: "Couldn't check" };
      return { href, ok: true, why: "Couldn't check" };
    }
  };

  const results: Result[] = [];
  for (let i = 0; i < links.length; i += 6) results.push(...(await Promise.all(links.slice(i, i + 6).map(one))));
  return NextResponse.json({ ok: true, results });
}

export function GET() {
  return error(405, "method", "Use POST.");
}
