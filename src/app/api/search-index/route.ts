import { NextResponse } from "next/server";
import { getSearchIndex } from "@/lib/server/content";

/** The search panel loads this the first time it opens. Same content the pages show. */
export async function GET() {
  return NextResponse.json({ ok: true, items: await getSearchIndex() }, { headers: { "cache-control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } });
}
