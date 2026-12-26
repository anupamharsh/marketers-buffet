import { NextResponse } from "next/server";
import { q } from "@/lib/server/db";
import { clean, guard, isEmail, readJson, error } from "@/lib/server/security";
import { remember } from "@/lib/server/people";
import { sendEmail } from "@/lib/server/brevo";
import { esc, letter, ownerEmail, siteUrl } from "@/lib/server/mail";

const KEYS = ["name", "phone", "role", "links", "followers", "topic", "outcomes", "audience", "past", "dates"] as const;

/** Host application → mb.host_applications (status New) + the "host" label (no newsletter) + a note to Harsh. */
export async function POST(req: Request) {
  const b = await readJson<Record<string, unknown>>(req, 20_000);
  if (!b || !isEmail(b.email)) return error(422, "invalid_email", "That email doesn't look right. Check for typos?");
  const data: Record<string, string> = {};
  for (const k of KEYS) data[k] = k === "outcomes" ? (typeof b[k] === "string" ? String(b[k]).trim().slice(0, 1000) : "") : clean(b[k], k === "links" ? 400 : 200);
  if (!data.name || !data.topic || !data.outcomes) return error(422, "invalid", "Add your name, the topic and what people will learn.");
  const blocked = await guard(req, "host", b.token);
  if (blocked) return blocked;
  const email = String(b.email).trim().toLowerCase();
  await q("insert into mb.host_applications (email, data) values ($1, $2)", [email, JSON.stringify(data)]);
  await remember({ email, source: "host", consent: false, page: "/masterclasses/host", item: data.topic.slice(0, 120), utm: b.utm }).catch(() => {});
  const to = ownerEmail();
  if (to)
    await sendEmail(
      to,
      `Host application: ${data.topic.slice(0, 80)}`,
      letter(`<p>New host application from <strong>${esc(data.name)}</strong> (${esc(email)}).</p><p><strong>Topic:</strong> ${esc(data.topic)}</p><p><strong>Outcomes:</strong><br>${esc(data.outcomes).replace(/\n/g, "<br>")}</p>`, { label: "Open the dashboard", href: `${siteUrl()}/admin?tab=hosts` }),
    ).catch(() => false);
  return NextResponse.json({ ok: true });
}
