import { NextResponse } from "next/server";
import { deviceId, ipHash, readJson } from "@/lib/server/security";
import { buffSettings, buildMessages, callAI, cited, logQuestion, suggestions, toLinks, usage } from "@/lib/server/buff";
import { FAIL_TEXT, INTENTS, LIMITS, type BuffRequest, type BuffResponse, type BuffTurn, type Intent } from "@/lib/buff";

/*
 * POST /api/buff — one Buff AI answer.
 * Order of work, cheapest first:
 *  1. "What is this place?" is a fixed answer from the admin (no AI).
 *  2. Find me a read / Pick me a template rank the site's own lists (For you scoring)
 *     and work even when the AI is off, down or over its cap. The AI only writes the line.
 *  3. Everything else goes to the AI with the page text, the selection and a short
 *     list of real items it may point at.
 * Limits: per visitor per day, and AI answers per day and per month for the whole site.
 */

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\u0000/g, "").trim().slice(0, n) : "");
const json = (b: BuffResponse, status = 200) => NextResponse.json(b, { status, headers: { "cache-control": "no-store" } });

function sameSite(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    return host === req.headers.get("host") || host === new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://marketersbuffet.com").host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!sameSite(req)) return json({ ok: false, message: FAIL_TEXT }, 403);
  const b = await readJson<BuffRequest>(req, 12_000);
  const intent: Intent = INTENTS.includes(b?.intent as Intent) ? (b!.intent as Intent) : "ask";
  const question = clip(b?.question, LIMITS.question);
  const selected = clip(b?.selected, LIMITS.selected);
  const page = { path: clip(b?.page?.path, 200) || "/", title: clip(b?.page?.title, 200), text: clip(b?.page?.text, LIMITS.page) };
  const history: BuffTurn[] = Array.isArray(b?.history)
    ? b!.history
        .filter((t) => t && (t.role === "user" || t.role === "buff") && typeof t.text === "string")
        .slice(-LIMITS.turns)
        .map((t) => ({ role: t.role, text: t.text.slice(0, 600) }))
    : [];
  if ((intent === "ask" || intent === "roast") && question.length < 2) return json({ ok: false, message: "Type a question first." }, 422);
  if (["explain", "example", "funnier"].includes(intent) && !selected) return json({ ok: false, message: "Select some text on the page first." }, 422);

  const who = ipHash(req) + (deviceId(req) ? `:${deviceId(req)!.slice(0, 12)}` : "");
  const log = (status: string, tokens = 0) => logQuestion({ who, intent, question: question || selected.slice(0, 120), path: page.path, status, tokens }).catch(() => {});

  try {
    const [cfg, use] = await Promise.all([buffSettings(), usage(who)]);
    // Per browser, and 3x that per network (an office or a shared Wi-Fi), so clearing cookies doesn't reset it.
    if (use.mine >= cfg.perVisitor || use.ip >= cfg.perVisitor * 3) {
      await log("limited");
      return json({ ok: false, message: `That's ${cfg.perVisitor} questions today. Buff needs a nap. Come back tomorrow.` }, 429);
    }

    if (intent === "place") {
      await log("plain");
      return json({ ok: true, text: cfg.place, links: [{ title: "Five questions, then picks for you", href: "/for-you", label: "For you" }], source: "plain" });
    }

    const lists = intent === "read" || intent === "template";
    const items = await suggestions(intent, question, b?.answers, lists ? 4 : 5);
    const aiAllowed = cfg.on && use.today < cfg.daily && use.month < cfg.monthly;

    const plain = () => {
      if (intent === "read") return { text: items.length ? "Here's where I'd start." : "Nothing new to suggest right now. The blog has everything.", links: toLinks(items.slice(0, 3)) };
      if (intent === "template") return { text: items.length ? "These are the ones people grab most." : "Have a look at the templates page.", links: toLinks(items.slice(0, 3)) };
      return null;
    };

    if (!aiAllowed) {
      const p = plain();
      await log(cfg.on ? "capped" : "off");
      if (p) return json({ ok: true, ...p, source: "plain" });
      return json({ ok: false, message: cfg.on ? "Buff has answered a lot today. Try again tomorrow." : "Buff is taking a break. The search and the blog still work." }, 503);
    }

    const ai = await callAI(buildMessages({ intent, question, selected, page, history, items }));
    if (!ai) {
      const p = plain();
      await log("error");
      if (p) return json({ ok: true, ...p, source: "plain" });
      return json({ ok: false, message: FAIL_TEXT }, 502);
    }
    await log("ai", ai.tokens);
    const c = cited(ai.text, items);
    // Lists always show links; free answers show only the items the AI pointed at.
    const links = toLinks(lists ? (c.items.length ? c.items : items.slice(0, 3)) : c.items);
    return json({ ok: true, text: c.text, links, source: "ai" });
  } catch (e) {
    console.warn("buff: failed:", (e as Error).message);
    return json({ ok: false, message: FAIL_TEXT }, 500);
  }
}
