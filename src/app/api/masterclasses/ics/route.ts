import { getMasterclass } from "@/lib/server/events";
import { siteUrl } from "@/lib/server/mail";
import { icsFile } from "@/content/events";

/** GET ?slug=  The session as a calendar file (Apple, Outlook). No join link in it. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const m = await getMasterclass(slug);
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(icsFile(m, siteUrl()), { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${slug}.ics"` } });
}
