import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error } from "@/lib/server/security";
import { getMasterclass, hasTicket } from "@/lib/server/events";
import { endOf } from "@/content/events";

/** GET ?slug=  Certificate of attendance (PDF) for a ticket holder, after the session. */
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const m = await getMasterclass(slug);
  if (!m || !(await hasTicket(slug, user))) return error(404, "not_found", "No certificate for that session.");
  if (Date.now() < endOf(m)) return error(409, "not_yet", "The certificate opens after the session.");
  const [p] = await q<{ name: string | null }>("select name from mb.profiles where user_id = $1", [user.id]);
  const who = (p?.name || user.name || user.email || "").replace(/[^\x20-\x7E\xA0-\xFF]/g, "").slice(0, 60);
  const safe = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.04, 0.29);
  page.drawRectangle({ x: 0, y: 0, width: 842, height: 595, color: rgb(1, 0.78, 0.17) });
  page.drawRectangle({ x: 30, y: 30, width: 782, height: 535, color: rgb(0.97, 0.96, 0.94) });
  const centre = (s: string, y: number, size: number, f = font) => page.drawText(safe(s), { x: (842 - f.widthOfTextAtSize(safe(s), size)) / 2, y, size, font: f, color: ink });
  centre("CERTIFICATE OF ATTENDANCE", 470, 16, bold);
  centre("This is to say that", 410, 13);
  centre(who, 360, 30, bold);
  centre("attended the live masterclass", 315, 13);
  centre(m.title.slice(0, 70), 270, 22, bold);
  centre(`with ${m.guest.name}${m.guest.role ? `, ${m.guest.role}` : ""}`, 235, 13);
  centre(`${new Date(m.startsAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" })} · ${m.minutes} minutes`, 205, 12);
  centre("Marketers Buffet", 110, 16, bold);
  centre("marketersbuffet.com", 90, 10);
  const pdf = await doc.save();
  return new Response(Buffer.from(pdf), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="certificate-${slug}.pdf"`, "cache-control": "private, no-store" } });
}
