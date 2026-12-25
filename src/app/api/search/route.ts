import { NextResponse } from "next/server";
import { clientIp, error } from "@/lib/server/security";
import { logSearch, search } from "@/lib/server/search";
import type { Kind } from "@/content/types";

const KINDS: Kind[] = ["blog", "automations", "ai-edge", "templates"];

// A light limit per server instance, so nobody can run up the free meaning-search quota.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 40;
}

/**
 * GET /api/search?q=&kind=   (no kind: everything)
 * Results by words and meaning. With `log=1` (the box stopped changing) the search and
 * its result count are saved, without names.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const query = (u.searchParams.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 100);
  const k = u.searchParams.get("kind");
  const kind = KINDS.includes(k as Kind) ? (k as Kind) : null;
  if (query.length < 2) return NextResponse.json({ ok: true, results: [], close: false });
  if (limited(clientIp(req))) return error(429, "slow_down", "Too many searches. Wait a moment.");
  const out = await search(query, kind);
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") || "");
  if (u.searchParams.get("log") === "1" && !local) await logSearch(query, kind, out.close ? 0 : out.results.length, out.meaning);
  return NextResponse.json({ ok: true, ...out }, { headers: { "cache-control": "no-store" } });
}
