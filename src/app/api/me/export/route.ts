import { q } from "@/lib/server/db";
import { getUser } from "@/lib/server/auth";
import { error } from "@/lib/server/security";

/** "Download my data": everything the site keeps about this account, as one JSON file. */
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) return error(401, "signed_out", "Sign in first.");
  const mail = (user.email ?? "").toLowerCase();
  const [profile, person, sources, bookmarks, views, orders, downloads, calls, comments, requests] = await Promise.all([
    q("select name, display_name, position, company, city, links, avatar, avatar_bg, photo_url, newsletter, updated_at from mb.profiles where user_id = $1", [user.id]),
    q("select email, first_source, latest_source, newsletter, works_on, created_at from mb.people where email = $1", [mail]),
    q("select source, page, item, consent, consent_text, created_at from mb.email_sources where email = $1 order by created_at", [mail]),
    q("select kind, slug, created_at from mb.bookmarks where user_id = $1", [user.id]),
    q("select kind, slug, viewed_at from mb.views where user_id = $1", [user.id]),
    q("select razorpay_order_id, amount, discount, status, created_at, paid_at from mb.orders where user_id = $1 or lower(email) = $2", [user.id, mail]),
    q("select template_slug, created_at from mb.downloads where user_id = $1 or lower(email) = $2", [user.id, mail]),
    q("select title, start_at, status from mb.calls where email = $1", [mail]),
    q("select kind, slug, name, body, status, reply, created_at from mb.comments where user_id = $1", [user.id]),
    q("select kind, body, status, created_at from mb.requests where user_id = $1", [user.id]),
  ]);
  const data = { exported_at: new Date().toISOString(), account: { email: user.email, created_at: user.createdAt, sign_in_methods: user.providers }, profile: profile[0] ?? null, email_list: person[0] ?? null, email_sources: sources, saved: bookmarks, recently_viewed: views, orders, downloads, calls, comments, requests };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="marketers-buffet-my-data.json"`, "cache-control": "no-store" },
  });
}
