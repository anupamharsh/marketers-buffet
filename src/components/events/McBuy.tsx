"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Turnstile, type TurnstileHandle } from "@/components/ui/Turnstile";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { CouponField } from "@/components/forms/CouponField";
import { checkout } from "@/lib/checkout";
import { track } from "@/lib/analytics";
import { formatPrice } from "@/lib/text";
import { WORDING } from "@/lib/sources";
import { googleCalendarLink, priceNow, type McState, type PublicMasterclass } from "@/content/events";

/** Booking box on a masterclass page: reserve, waitlist, join, or buy the recording. */
export function McBuy({ m, state, sample = false, site }: { m: PublicMasterclass; state: McState; sample?: boolean; site: string }) {
  const id = useId();
  const { session, ready, api } = useAuth();
  const ts = useRef<TurnstileHandle>(null);
  const [mine, setMine] = useState<{ ticket: boolean; join: string | null } | null>(null);
  const [consent, setConsent] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [booked, setBooked] = useState(false);
  const path = `/masterclasses/${m.slug}`;
  useEffect(() => {
    if (!sample) track({ event: "masterclass_view", slug: m.slug });
  }, [m.slug, sample]);
  useEffect(() => {
    if (!session || sample) return;
    api(`/api/masterclasses/mine?slug=${encodeURIComponent(m.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setMine({ ticket: d.ticket, join: d.join ?? null }))
      .catch(() => {});
  }, [session, api, m.slug, sample, booked]);

  const recording = state === "ended";
  const price = recording ? (m.recordingPrice ?? 0) : priceNow(m);
  const membersOnly = Boolean(m.publicFrom && Date.now() < Date.parse(m.publicFrom));

  if (sample)
    return (
      <div className="grid gap-3">
        <p className="rounded-[14px] bg-paleyellow p-3 text-[0.95rem] font-bold">This is a sample to show the format.</p>
        <p className="h4">Get notified when the first real session opens</p>
        <NewsletterForm location="masterclass_sample" source="masterclass_waitlist" item="sample" button="Get notified" success="You're on the list. Miss Deck will take attendance." />
      </div>
    );
  if (state === "cancelled") return <p className="font-bold">This session was cancelled. Ticket holders get an email about a refund or a new date.</p>;

  const calendar = (
    <div className="flex flex-wrap gap-2">
      <a href={googleCalendarLink(m, site)} target="_blank" rel="noopener noreferrer" className="btn btn-second btn-sm">
        Google Calendar
      </a>
      <a href={`/api/masterclasses/ics?slug=${encodeURIComponent(m.slug)}`} className="btn btn-second btn-sm">
        Apple or Outlook (.ics)
      </a>
    </div>
  );

  if (mine?.ticket || booked)
    return (
      <div role="status" className="grid gap-3">
        <p className="h4">{recording ? "The recording is yours." : "You're in."}</p>
        {mine?.join ? (
          <a href={mine.join} target="_blank" rel="noopener noreferrer" className="btn btn-main">
            Join the session
          </a>
        ) : null}
        {recording ? (
          <Link href="/account?tab=calls" className="btn btn-main">
            Watch in your account
          </Link>
        ) : (
          <>
            <p className="text-[0.95rem]">The join link shows here and in your account 15 minutes before the start. We email you a day before and an hour before.</p>
            {calendar}
            <button
              type="button"
              className="link justify-self-start text-[0.95rem] font-semibold"
              onClick={() => {
                const url = `${site}${path}`;
                if (navigator.share) void navigator.share({ title: m.title, url }).catch(() => {});
                else void navigator.clipboard.writeText(url).then(() => setErr("Link copied. Send it to a friend."));
              }}
            >
              Invite a friend
            </button>
          </>
        )}
        {err ? <p className="text-[0.9rem] font-semibold">{err}</p> : null}
      </div>
    );

  if (state === "soldout" || (recording && !(m.hasRecording && m.recordingPrice)))
    return (
      <div className="grid gap-3">
        <p className="h4">{recording ? "This session has ended." : "Sold out."}</p>
        <p className="text-[0.95rem]">{recording ? "Join the list to hear about the next one." : "Join the waitlist. If a seat opens or a new date is added, you hear first."}</p>
        <NewsletterForm location="masterclass_waitlist" source="masterclass_waitlist" item={m.slug} button="Tell me first" success="You're on the list." />
      </div>
    );

  if (ready && !session)
    return (
      <div className="grid gap-3">
        <p className="h4">{formatPrice(price)}</p>
        <p className="text-[0.95rem]">{membersOnly ? "Members can book now, before everyone else. Sign in or make a free account." : "Sign in first, so your seat and join link are saved to your account."}</p>
        <Link href={`/signin?next=${encodeURIComponent(path)}`} className="btn btn-main">
          Sign in to {recording ? "buy the recording" : "reserve a seat"}
        </Link>
      </div>
    );

  async function buy() {
    setBusy(true);
    setErr(null);
    try {
      await checkout({ api, items: [{ kind: "masterclass", slug: m.slug }], email: "", consent, coupon, token: await ts.current?.wait() });
      track({ event: "masterclass_book", slug: m.slug, value: total !== null ? total / 100 : price });
      setBooked(true);
    } catch (x) {
      setErr((x as Error).message);
      ts.current?.reset();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-3">
      <p className="h4">
        {total !== null ? (
          <>
            {formatPrice(total / 100)} <s className="text-[0.9rem] font-semibold opacity-70">{formatPrice(price)}</s>
          </>
        ) : (
          <>
            {formatPrice(price)}
            {!recording && price < m.price ? <s className="ml-2 text-[0.9rem] font-semibold opacity-70">{formatPrice(m.price)}</s> : null}
          </>
        )}
      </p>
      {!recording && price < m.price && m.earlyUntil ? <p className="-mt-2 text-[0.9rem] font-semibold">Early-bird price until {new Date(m.earlyUntil).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" })}.</p> : null}
      <label htmlFor={`${id}-c`} className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.95rem]">
        <input id={`${id}-c`} type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] h-5 w-5 shrink-0 accent-[#1a0b4b]" />
        <span>{WORDING.newsletterTick}</span>
      </label>
      <CouponField
        items={[{ kind: "masterclass", slug: m.slug }]}
        value={coupon}
        onChange={(c, t) => {
          setCoupon(c);
          setTotal(c ? t : null);
        }}
      />
      <Turnstile ref={ts} />
      <button type="button" className="btn btn-main" disabled={busy || !ready} onClick={buy}>
        {busy ? "Opening checkout…" : recording ? "Buy the recording" : "Reserve a seat"}
      </button>
      {err ? (
        <p role="alert" className="text-[0.95rem] font-bold text-[#b3320b]">
          {err}
        </p>
      ) : null}
      <p className="text-[0.85rem] font-semibold">{m.refund}</p>
    </div>
  );
}

/** "Want a full course on this?" after a session (functional spec, "Interest and course building"). */
export function CourseInterest({ topic }: { topic: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [f, setF] = useState({ email: "", level: "", want: "", price: "" });
  if (state === "done") return <p className="font-bold">Thanks. That decides what gets built next.</p>;
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        await fetch("/api/masterclasses/interest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topic, ...f }) }).catch(() => {});
        setState("done");
      }}
    >
      <p className="h4">Want a full course on this?</p>
      <label className="grid gap-1 text-[0.95rem] font-semibold">
        Your experience
        <select className="field" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>
          <option value="">Choose one</option>
          <option>Just starting</option>
          <option>1 to 3 years</option>
          <option>3 years or more</option>
        </select>
      </label>
      <label className="grid gap-1 text-[0.95rem] font-semibold">
        What do you want to learn?
        <input className="field" maxLength={300} value={f.want} onChange={(e) => setF({ ...f, want: e.target.value })} />
      </label>
      <label className="grid gap-1 text-[0.95rem] font-semibold">
        What would you pay for a full course?
        <select className="field" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })}>
          <option value="">Choose one</option>
          <option>Under ₹999</option>
          <option>₹999 to ₹2,999</option>
          <option>₹3,000 to ₹6,999</option>
          <option>₹7,000 or more</option>
        </select>
      </label>
      <label className="grid gap-1 text-[0.95rem] font-semibold">
        Email (optional, to hear when it opens)
        <input type="email" className="field" maxLength={254} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </label>
      <button type="submit" className="btn btn-main justify-self-start" disabled={state === "busy"}>
        Send
      </button>
    </form>
  );
}
