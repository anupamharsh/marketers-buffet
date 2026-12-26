import "server-only";
import { q } from "./db";
import { sendEmail } from "./brevo";
import { emailOfUser, esc, letter, siteUrl } from "./mail";
import { KIND_PATH } from "@/content";
import type { Kind } from "@/content/types";

/*
 * Reply emails (round 2 suggested additions): one email when Harsh answers a comment or
 * finishes a request. Only signed-in people have an email on file; each goes out once.
 */

export async function emailCommentReply(id: string) {
  const rows = await q<{ user_id: string | null; kind: Kind; slug: string; body: string; reply: string | null; reply_emailed: boolean }>(
    "select user_id, kind, slug, body, reply, reply_emailed from mb.comments where id = $1",
    [id],
  );
  const c = rows[0];
  if (!c || !c.reply || c.reply_emailed) return false;
  const to = await emailOfUser(c.user_id);
  if (!to) return false;
  const link = `${siteUrl()}${KIND_PATH[c.kind] ?? ""}/${c.slug}#comments`;
  const ok = await sendEmail(
    to,
    "Harsh replied to your comment",
    letter(
      `<p>Hi,</p><p>You wrote:</p><blockquote style="margin:0;padding:12px 16px;background:#f7f5f0;border-radius:12px">${esc(c.body.slice(0, 600))}</blockquote><p>Harsh replied:</p><blockquote style="margin:0;padding:12px 16px;background:#d9c8ff;border-radius:12px">${esc(c.reply)}</blockquote>`,
      { label: "See it on the page", href: link },
    ),
  );
  if (ok) await q("update mb.comments set reply_emailed = true where id = $1", [id]);
  return ok;
}

export async function emailRequestDone(id: string) {
  const rows = await q<{ user_id: string | null; body: string; link: string | null; done_emailed: boolean; status: string }>(
    "select user_id, body, link, done_emailed, status from mb.requests where id = $1",
    [id],
  );
  const r = rows[0];
  if (!r || r.status !== "done" || r.done_emailed) return false;
  const to = await emailOfUser(r.user_id);
  if (!to) return false;
  const href = r.link ? (r.link.startsWith("/") ? `${siteUrl()}${r.link}` : r.link) : `${siteUrl()}/account?tab=activity`;
  const ok = await sendEmail(
    to,
    "Your request is done",
    letter(`<p>Hi,</p><p>You asked for:</p><blockquote style="margin:0;padding:12px 16px;background:#f7f5f0;border-radius:12px">${esc(r.body.slice(0, 600))}</blockquote><p>It's done${r.link ? ". Here it is." : "."}</p>`, {
      label: r.link ? "Read it" : "See your requests",
      href,
    }),
  );
  if (ok) await q("update mb.requests set done_emailed = true where id = $1", [id]);
  return ok;
}
