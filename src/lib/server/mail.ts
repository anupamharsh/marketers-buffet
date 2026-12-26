import "server-only";

/* Small helpers for the site's own emails (sent through Brevo, see brevo.ts). */

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://www.marketersbuffet.com").replace(/\/$/, "");
/** Where notes for Harsh go: OWNER_EMAIL, else the first ADMIN_EMAILS address. */
export const ownerEmail = () => (process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS || "").split(",")[0] || "").trim().toLowerCase() || null;

/** A plain, readable email: system font, 600px, indigo text, one optional button. */
export function letter(body: string, button?: { label: string; href: string }) {
  const btn = button
    ? `<p style="margin:28px 0"><a href="${esc(button.href)}" style="background:#1a0b4b;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:999px;display:inline-block">${esc(button.label)}</a></p>`
    : "";
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;color:#1a0b4b;font-size:16px;line-height:1.6">${body}${btn}<p style="margin-top:32px;font-size:13px;color:#4a3f73">Marketers Buffet · <a href="${siteUrl()}" style="color:#4a3f73">${siteUrl().replace(/^https?:\/\//, "")}</a></p></div>`;
}

/** The person's email for a signed-in account id (comments and requests keep only the id). */
export async function emailOfUser(userId: string | null | undefined) {
  if (!userId) return null;
  const { q } = await import("./db");
  const rows = await q<{ email: string | null }>("select email from auth.users where id = $1", [userId]).catch(() => []);
  return rows[0]?.email?.toLowerCase() ?? null;
}
