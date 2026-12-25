import "server-only";
import { q } from "./db";
import { sendEmail } from "./brevo";

/**
 * "When a template is updated, buyers get one email with the new file." Sent once per
 * new version number, to everyone who bought it (paid) or downloaded it (free). The link
 * goes to My library, because download links expire.
 */
export async function emailTemplateUpdate(slug: string, name: string, version: string, note: string | undefined) {
  const rows = await q<{ email: string }>(
    `select distinct lower(email) as email from (
       select o.email from mb.orders o left join mb.order_items i on i.order_id = o.id
       where o.status = 'paid' and coalesce(i.slug, o.template_slug) = $1 and coalesce(i.kind, 'template') = 'template'
       union all
       select d.email from mb.downloads d where d.template_slug = $1
     ) x where email is not null`,
    [slug],
  );
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://marketersbuffet.com";
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  let sent = 0;
  for (const r of rows) {
    const ok = await sendEmail(
      r.email,
      `${name} has a new version (${version})`,
      `<p>Hi,</p>
       <p><strong>${esc(name)}</strong> has been updated to version ${esc(version)}.${note ? ` What changed: ${esc(note)}` : ""}</p>
       <p>It's free for you. Get the new file from your library: <a href="${site}/account?tab=purchases">${site}/account</a> (sign in with this email).</p>
       <p>Marketers Buffet</p>`,
    ).catch(() => false);
    if (ok) sent++;
  }
  return sent;
}
