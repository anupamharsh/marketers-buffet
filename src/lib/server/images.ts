import "server-only";
import { randomBytes } from "node:crypto";
import { q } from "./db";
import { MEDIA_BUCKET, publicMediaUrl, putObject } from "./storage";

/* Picture library helpers (round 2 "Pictures"): accepted types, keys, sizes, the SVG check. */

export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/svg+xml": "svg" };
export const MAX_IMAGE = 8 * 1024 * 1024;

const safe = (name: string) => name.replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "picture";

/** uploads/2026/12/1a2b3c4d-file-name.jpg */
export function mediaKey(name: string, ext: string) {
  const d = new Date();
  return `uploads/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${randomBytes(4).toString("hex")}-${safe(name)}.${ext}`;
}
export const KEY_RE = /^uploads\/\d{4}\/\d{2}\/[0-9a-f]{8}-[a-z0-9-]{1,50}\.(jpg|png|webp|svg)$/;

/** Pixel size from the first bytes of a PNG, JPEG, WebP or GIF. */
export function imageSize(b: Buffer): { w: number; h: number } | null {
  if (b.length < 30) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.toString("ascii", 0, 3) === "GIF") return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (kind === "VP8L") {
      const bits = b.readUInt32LE(21);
      return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >> 14) & 0x3fff) };
    }
    if (kind === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const m = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

/** Which type the bytes really are (the name or the browser's word is not trusted). */
export function sniff(b: Buffer): string | null {
  if (b.length < 12) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/**
 * SVGs can carry scripts. Anything that could run code or load something from
 * elsewhere is refused (not repaired), and the size is read from the file.
 */
export function checkSvg(text: string): { ok: true; w: number | null; h: number | null } | { ok: false; why: string } {
  if (!/<svg[\s>]/i.test(text)) return { ok: false, why: "That file isn't an SVG picture." };
  const bad = [
    /<script/i,
    /<foreignObject/i,
    /<(iframe|embed|object|audio|video|link|meta|style[^>]*>[^<]*@import)/i,
    /\son[a-z]+\s*=/i,
    /javascript:/i,
    /<!ENTITY/i,
    /\b(?:xlink:)?href\s*=\s*["']\s*(?!#|data:image\/(?:png|jpe?g|webp|gif);)/i,
    /url\(\s*["']?\s*(?!#|data:image\/)/i,
  ];
  if (bad.some((r) => r.test(text))) return { ok: false, why: "This SVG has scripts or outside links in it, so it can't be used. Export it again as a plain SVG, or use PNG." };
  const tag = text.match(/<svg[^>]*>/i)?.[0] ?? "";
  const num = (re: RegExp) => {
    const m = tag.match(re);
    const n = m ? parseFloat(m[1]) : NaN;
    return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  };
  const vb = tag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  const w = num(/\swidth\s*=\s*["']?([\d.]+)(?:px)?["'\s>]/i) ?? (vb ? Math.round(parseFloat(vb[1])) : null);
  const h = num(/\sheight\s*=\s*["']?([\d.]+)(?:px)?["'\s>]/i) ?? (vb ? Math.round(parseFloat(vb[2])) : null);
  return { ok: true, w, h };
}

export type MediaRow = { id: string; url: string; path: string; name: string | null; alt: string | null; width: number | null; height: number | null; mime: string; size: number; created_at: string };

/** Adds a stored file to the library. */
export async function addMedia(m: { key: string; name: string; alt?: string | null; mime: string; size: number; w?: number | null; h?: number | null; parent?: string | null; by: string }) {
  const rows = await q<MediaRow>(
    `insert into mb.media (path, url, name, alt, mime, size, width, height, parent, created_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     on conflict (path) do update set alt = coalesce(excluded.alt, mb.media.alt)
     returning id::text, url, path, name, alt, width, height, mime, size, created_at::text`,
    [m.key, publicMediaUrl(m.key), m.name.slice(0, 120), m.alt ? m.alt.slice(0, 200) : null, m.mime, m.size, m.w ?? null, m.h ?? null, m.parent && /^[0-9a-f-]{36}$/.test(m.parent) ? m.parent : null, m.by],
  );
  return rows[0];
}

/** Stores bytes the server already holds (SVGs, pasted pictures) and adds them to the library. */
export async function storeMedia(body: Buffer, mime: string, name: string, by: string, size?: { w: number | null; h: number | null } | null, alt?: string | null) {
  const ext = IMAGE_TYPES[mime];
  if (!ext) throw new Error("type");
  const key = mediaKey(name, ext);
  await putObject(MEDIA_BUCKET(), key, body, mime);
  const s = size ?? imageSize(body);
  return addMedia({ key, name, alt, mime, size: body.length, w: s?.w ?? null, h: s?.h ?? null, by });
}
