import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getEbook } from "@/lib/server/events";
import { readEbookLink } from "@/lib/server/links";
import { signedDownload } from "@/lib/server/storage";

/**
 * The e-book file, through a signed 30-minute link. PDFs get the buyer's email at the
 * foot of every page ("Watermark", functional spec). Other formats go out as they are.
 */
export async function GET(req: Request) {
  const who = readEbookLink(new URL(req.url).searchParams);
  if (!who) return new Response("This link has expired. Get a fresh one from your account.", { status: 410 });
  const e = await getEbook(who.slug);
  if (!e?.fileKey) return new Response("Not found", { status: 404 });
  const name = e.fileKey.split("/").pop() || `${e.slug}.pdf`;
  const src = await signedDownload(e.fileKey, name, 120);
  const res = await fetch(src);
  if (!res.ok) return new Response("The file isn't reachable right now. Try again in a minute.", { status: 502 });
  let body: Uint8Array = new Uint8Array(await res.arrayBuffer());
  const isPdf = /\.pdf$/i.test(name) || (body[0] === 0x25 && body[1] === 0x50);
  if (isPdf && e.watermark) {
    try {
      const doc = await PDFDocument.load(body, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const text = `Licensed to ${who.email.replace(/[^\x20-\x7E]/g, "")}. Please don't share this file.`;
      for (const page of doc.getPages()) {
        const { width } = page.getSize();
        const size = 7;
        page.drawText(text, { x: (width - font.widthOfTextAtSize(text, size)) / 2, y: 10, size, font, color: rgb(0.45, 0.42, 0.55) });
      }
      body = await doc.save();
    } catch (err) {
      console.error("watermark failed", e.slug, (err as Error).message);
    }
  }
  return new Response(Buffer.from(body), {
    headers: { "content-type": isPdf ? "application/pdf" : res.headers.get("content-type") || "application/octet-stream", "content-disposition": `attachment; filename="${name}"`, "cache-control": "private, no-store" },
  });
}
