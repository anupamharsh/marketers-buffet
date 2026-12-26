import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { siteUrl } from "./mail";

/* Signed links for files the server has to change on the way out (e-books with the buyer's email). */

const secret = () => process.env.LINK_SECRET || process.env.IP_HASH_SALT || "dev-link-secret";
const sign = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url");

export function ebookLink(slug: string, email: string, minutes = 30) {
  const x = Math.floor(Date.now() / 1000) + minutes * 60;
  const e = Buffer.from(email.toLowerCase()).toString("base64url");
  return `${siteUrl()}/api/ebooks/file?s=${encodeURIComponent(slug)}&e=${e}&x=${x}&t=${sign(`${slug}|${e}|${x}`)}`;
}

export function readEbookLink(p: URLSearchParams): { slug: string; email: string } | null {
  const slug = p.get("s") || "";
  const e = p.get("e") || "";
  const x = Number(p.get("x"));
  const t = p.get("t") || "";
  if (!slug || !e || !(x > Date.now() / 1000)) return null;
  const want = Buffer.from(sign(`${slug}|${e}|${x}`));
  const got = Buffer.from(t);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { slug, email: Buffer.from(e, "base64url").toString("utf8") };
}
