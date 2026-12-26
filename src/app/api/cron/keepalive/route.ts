import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { q } from "@/lib/server/db";
import { purgeBin } from "@/lib/server/stickers";

/** Daily ping from cron-job.org so the free Supabase project never pauses. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const ok = secret.length > 0 && got.length === secret.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret));
  if (!ok) return NextResponse.json({ ok: false }, { status: 401 });
  const rows = await q<{ pinged_at: string }>("update mb.keepalive set pinged_at = now() where id = 1 returning pinged_at");
  // Housekeeping (For you privacy rules): the "stuck on" line is kept 90 days at most,
  // and day-by-day read counts only need to cover the last 28 days.
  await q(
    `update mb.profiles set for_you = for_you - 'stuck' - 'stuckAt'
     where for_you ? 'stuckAt' and (for_you->>'stuckAt')::timestamptz < now() - interval '90 days'`,
  );
  await q("delete from mb.reads where day < current_date - 90");
  // Buff AI question log: 90 days (Privacy page).
  await q("delete from mb.buff_log where created_at < now() - interval '90 days'");
  // Writing editor version history: 90 days (round 2).
  await purgeBin().catch((e) => console.error("sticker bin purge failed", e));
  await q("delete from mb.sticker_stats where day < current_date - 400");
  await q("delete from mb.scroll where day < current_date - 400");
  await q("delete from mb.helpful where created_at < now() - interval '400 days'");
  await q("delete from mb.searches where created_at < now() - interval '90 days'");
  await q("delete from mb.content_versions where created_at < now() - interval '90 days'");
  return NextResponse.json({ ok: true, pingedAt: rows[0]?.pinged_at });
}
