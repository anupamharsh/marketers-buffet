import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { dropAlerts, masterclassReminders, unpaidReminders, waitlistNotes, weeklyReport } from "@/lib/server/reports";

/**
 * Hourly ping from cron-job.org (Authorization: Bearer CRON_SECRET): masterclass
 * reminders, the waitlist note, one "try again" after an unpaid checkout, drop alerts
 * (once a day) and the Monday summary (Mondays after 9am IST). Each job runs on its own,
 * so one failing doesn't stop the others.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET || "";
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const ok = secret.length > 0 && got.length === secret.length && timingSafeEqual(Buffer.from(got), Buffer.from(secret));
  if (!ok) return NextResponse.json({ ok: false }, { status: 401 });
  const run = async (name: string, fn: () => Promise<number>) => {
    try {
      return [name, await fn()] as const;
    } catch (e) {
      console.error(`hourly ${name} failed`, (e as Error).message);
      return [name, "error"] as const;
    }
  };
  const done = [await run("reminders", masterclassReminders), await run("waitlist", () => waitlistNotes()), await run("unpaid", unpaidReminders), await run("alerts", dropAlerts), await run("weekly", () => weeklyReport())];
  return NextResponse.json({ ok: true, done: Object.fromEntries(done) });
}
