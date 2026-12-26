"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { authConfigured } from "@/lib/supabase-browser";
import type { Kind } from "@/content/types";
import { KIND_PATH } from "@/content";
import { formatDate, formatPrice } from "@/lib/text";
import { Icon } from "@/components/ui/Icon";
import { Avatar } from "@/components/ui/Avatar";
import { toast } from "@/components/ui/Toaster";
import { ProfileForm, SettingsPanel } from "./ProfileForm";
import { Card } from "./Card";

/*
 * Your Account (round 2): one calm page, a menu on the left (a sideways row on phones),
 * white cards on off-white. No page characters, stickers or patterns.
 * Empty parts say what to do next, with one button.
 */

export type Me = {
  user: { id: string; email: string | null; createdAt: string | null; providers: string[] };
  profile: { name: string; displayName: string; position: string; company: string; city: string; links: Record<string, string>; avatar: string | null; avatarBg: string | null; photo: string | null; newsletter: boolean };
  bookmarks: { kind: Kind; slug: string; created_at: string }[];
  purchases: { kind: "template" | "sticker_pack"; slug: string; name: string | null; amount: number; paid_at: string; razorpay_order_id: string }[];
  downloads: { template_slug: string; created_at: string }[];
  views: { kind: Kind; slug: string; viewed_at: string }[];
  calls: { uid: string; title: string | null; start_at: string | null; end_at: string | null; status: string; join_url: string | null }[];
  comments: { id: string; kind: Kind; slug: string; body: string; status: string; reply: string | null; reply_at: string | null; created_at: string }[];
  requests: { id: string; kind: Kind; body: string; status: string; link: string | null; votes: number; created_at: string }[];
  items: Record<string, { label: string; title: string; sub: string; href: string }>;
  templates: Record<string, { name: string; price: number | null }>;
};

const TABS = [
  { id: "home", label: "Home", icon: "user" },
  { id: "library", label: "My library", icon: "bookmark" },
  { id: "purchases", label: "Downloads and purchases", icon: "download" },
  { id: "calls", label: "Calls and masterclasses", icon: "calendar" },
  { id: "activity", label: "My comments and requests", icon: "message-circle" },
  { id: "profile", label: "Profile", icon: "pencil" },
  { id: "settings", label: "Settings", icon: "settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];
/** Older links (emails, buttons) still land in the right place. */
const OLD: Record<string, Tab> = { saved: "library", viewed: "library", downloads: "purchases" };

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
const when = (iso: string) => `${formatDate(iso)} · ${time(iso)}`;
const SECTION: Record<Kind, string> = { blog: "Blog", automations: "Automations", "ai-edge": "AI in Marketing", templates: "Templates" };


/** Never a blank box: what to do next, with one button. */
function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="grid justify-items-start gap-3 rounded-[16px] bg-offwhite p-5">
      <p>{text}</p>
      <Link href={href} className="btn btn-main btn-sm">
        {cta}
      </Link>
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <li className="flex flex-wrap items-center gap-3 rounded-[16px] border border-indigo/10 p-4">{children}</li>;
}

export function Account() {
  const router = useRouter();
  const { session, ready, api, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("home");
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") ?? "";
    const v = (OLD[t] ?? t) as Tab;
    if (TABS.some((x) => x.id === v)) setTab(v);
  }, []);

  useEffect(() => {
    if (ready && !session && authConfigured()) router.replace("/signin?next=/account");
  }, [ready, session, router]);

  const load = useCallback(() => {
    if (!session) return;
    api("/api/me")
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "Couldn't load your account.");
        setMe(d as Me);
      })
      .catch((x) => setErr((x as Error).message));
  }, [session, api]);
  useEffect(load, [load]);

  const pick = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, "", `/account?tab=${t}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  async function redownload(slug: string, kind: "template" | "sticker_pack" = "template") {
    const r = await api("/api/me/download", { method: "POST", body: JSON.stringify({ slug, kind }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.links?.length) return toast(d.message || "Couldn't get the file. Try again.");
    window.location.assign(d.links[0].url);
  }

  if (!authConfigured()) return <p className="rounded-[20px] border border-indigo/14 bg-white p-8">Accounts aren&apos;t switched on yet. Check back soon.</p>;
  if (!ready || !session) return <p>Loading…</p>;
  if (err) return <p className="rounded-[20px] border border-indigo/14 bg-white p-8">{err}</p>;
  if (!me) return <p>Loading…</p>;

  const now = Date.now();
  const upcoming = me.calls.filter((c) => c.start_at && Date.parse(c.start_at) >= now).reverse();
  const past = me.calls.filter((c) => !c.start_at || Date.parse(c.start_at) < now);
  const saved = me.bookmarks.map((b) => ({ ...b, item: me.items[`${b.kind}:${b.slug}`] })).filter((b) => b.item);
  const viewed = me.views.map((v) => ({ ...v, item: me.items[`${v.kind}:${v.slug}`] })).filter((v) => v.item);
  const lastDownload = me.purchases[0]
    ? { name: me.purchases[0].name ?? me.templates[me.purchases[0].slug]?.name ?? me.purchases[0].slug, at: me.purchases[0].paid_at, slug: me.purchases[0].slug, kind: me.purchases[0].kind }
    : me.downloads[0]
      ? { name: me.templates[me.downloads[0].template_slug]?.name ?? me.downloads[0].template_slug, at: me.downloads[0].created_at, slug: me.downloads[0].template_slug, kind: "template" as const }
      : null;

  const ItemRows = ({ list }: { list: { kind: Kind; slug: string; item: { label: string; title: string; sub: string; href: string } }[] }) => (
    <ul className="grid gap-2">
      {list.map((r) => (
        <Row key={`${r.kind}:${r.slug}`}>
          <span className="pill pill-sm !bg-lilac">{r.item.label}</span>
          <span className="min-w-0 flex-1">
            <Link href={r.item.href} className="link font-semibold">
              {r.item.title}
            </Link>
            <span className="block truncate text-sm">{r.item.sub}</span>
          </span>
        </Row>
      ))}
    </ul>
  );

  const CallRow = ({ c, soon }: { c: Me["calls"][number]; soon: boolean }) => (
    <Row>
      <span className="grid h-10 w-10 place-items-center rounded-full bg-mint">
        <Icon name="calendar" size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{c.title || "Call"}</span>
        <span className="block text-sm">{c.start_at ? when(c.start_at) : "Time to be confirmed"}</span>
      </span>
      {soon ? (
        <span className="flex flex-wrap gap-2">
          {c.join_url ? (
            <a href={c.join_url} target="_blank" rel="noopener noreferrer" className="btn btn-main btn-sm">
              Join
            </a>
          ) : null}
          <a href={`https://cal.id/booking/${encodeURIComponent(c.uid)}`} target="_blank" rel="noopener noreferrer" className="btn btn-second btn-sm">
            Move or cancel
          </a>
        </span>
      ) : null}
    </Row>
  );

  const panel = (() => {
    switch (tab) {
      case "home":
        return (
          <div className="grid gap-5">
            <h2 className="h2">Hi, {me.profile.displayName}.</h2>
            <Card title="Next call or class">
              {upcoming[0] ? <ul><CallRow c={upcoming[0]} soon /></ul> : <Empty text="Nothing booked. A free 30-minute intro call is a good start." href="/book-a-call" cta="Book a call" />}
            </Card>
            <Card title="Last download">
              {lastDownload ? (
                <ul>
                  <Row>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{lastDownload.name}</span>
                      <span className="block text-sm">{formatDate(lastDownload.at)}</span>
                    </span>
                    <button type="button" className="btn btn-second btn-sm" onClick={() => redownload(lastDownload.slug, lastDownload.kind)}>
                      Download again
                    </button>
                  </Row>
                </ul>
              ) : (
                <Empty text="No downloads yet. The free templates are a good place to start." href="/templates?price=free" cta="See free templates" />
              )}
            </Card>
            <Card title="Saved" action={saved.length > 3 ? <button type="button" className="link text-sm" onClick={() => pick("library")}>See all {saved.length}</button> : null}>
              {saved.length ? <ItemRows list={saved.slice(0, 3)} /> : <Empty text="Nothing saved yet. Tap the bookmark on any card to keep it here." href="/blog" cta="Read the blog" />}
            </Card>
          </div>
        );
      case "library":
        return (
          <div className="grid gap-5">
            <Card title="Saved">{saved.length ? <ItemRows list={saved} /> : <Empty text="Nothing saved yet. Tap the bookmark on any post, automation or experiment to keep it here." href="/blog" cta="Read the blog" />}</Card>
            <Card title="Recently viewed">{viewed.length ? <ItemRows list={viewed} /> : <Empty text="Pages you read while signed in show up here." href="/automations" cta="See automations" />}</Card>
          </div>
        );
      case "purchases":
        return (
          <div className="grid gap-5">
            <Card title="Purchases">
              {me.purchases.length ? (
                <ul className="grid gap-2">
                  {me.purchases.map((p) => {
                    const pack = p.kind === "sticker_pack";
                    const name = p.name ?? me.templates[p.slug]?.name ?? p.slug;
                    return (
                      <Row key={`${p.razorpay_order_id}-${p.kind}-${p.slug}`}>
                        <span className="min-w-0 flex-1">
                          <Link href={pack ? `/stickers/${p.slug}` : `/templates/${p.slug}`} className="link font-semibold">
                            {name}
                          </Link>
                          <span className="block text-sm">
                            {formatPrice(p.amount / 100)} · {p.paid_at ? formatDate(p.paid_at) : ""}
                          </span>
                        </span>
                        <span className="flex flex-wrap gap-2">
                          <Link href={`/account/receipt?order=${encodeURIComponent(p.razorpay_order_id)}`} className="btn btn-second btn-sm">
                            Invoice
                          </Link>
                          <button type="button" className="btn btn-main btn-sm" onClick={() => redownload(p.slug, p.kind)}>
                            Download
                          </button>
                        </span>
                      </Row>
                    );
                  })}
                </ul>
              ) : (
                <Empty text="No purchases yet. Templates and sticker packs you buy stay here, with every update free." href="/templates" cta="See templates" />
              )}
            </Card>
            <Card title="Free downloads">
              {me.downloads.length ? (
                <ul className="grid gap-2">
                  {me.downloads.map((d, i) => (
                    <Row key={`${d.template_slug}-${i}`}>
                      <span className="min-w-0 flex-1">
                        <Link href={`/templates/${d.template_slug}`} className="link font-semibold">
                          {me.templates[d.template_slug]?.name ?? d.template_slug}
                        </Link>
                        <span className="block text-sm">{formatDate(d.created_at)}</span>
                      </span>
                      <button type="button" className="btn btn-second btn-sm" onClick={() => redownload(d.template_slug)}>
                        Download again
                      </button>
                    </Row>
                  ))}
                </ul>
              ) : (
                <Empty text="Free templates you download show up here." href="/templates?price=free" cta="See free templates" />
              )}
            </Card>
          </div>
        );
      case "calls":
        return (
          <div className="grid gap-5">
            <Card title="Coming up">
              {upcoming.length ? (
                <ul className="grid gap-2">
                  {upcoming.map((c) => (
                    <CallRow key={c.uid} c={c} soon />
                  ))}
                </ul>
              ) : (
                <Empty text="No calls booked. Book with this email and they show here, with the link to join." href="/book-a-call" cta="Book a call" />
              )}
            </Card>
            {past.length ? (
              <Card title="Past">
                <ul className="grid gap-2">
                  {past.map((c) => (
                    <CallRow key={c.uid} c={c} soon={false} />
                  ))}
                </ul>
              </Card>
            ) : null}
            <Card title="Masterclasses">
              <Empty text="The first masterclass is being planned. Join the list and you'll hear first." href="/masterclasses" cta="See masterclasses" />
            </Card>
          </div>
        );
      case "activity":
        return (
          <div className="grid gap-5">
            <Card title="My comments">
              {me.comments.length ? (
                <ul className="grid gap-2">
                  {me.comments.map((c) => (
                    <li key={c.id} className="grid gap-2 rounded-[16px] border border-indigo/10 p-4">
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <Link href={c.slug === "index" ? KIND_PATH[c.kind] : `${KIND_PATH[c.kind]}/${c.slug}`} className="link font-semibold">
                          {c.slug === "index" ? SECTION[c.kind] : (me.items[`${c.kind}:${c.slug}`]?.title ?? c.slug)}
                        </Link>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${c.status === "approved" ? "bg-mint" : c.status === "pending" ? "bg-paleyellow" : "bg-indigo/10"}`}>{c.status === "approved" ? "Live" : c.status === "pending" ? "Waiting for a check" : "Not shown"}</span>
                        <span className="ml-auto">{formatDate(c.created_at)}</span>
                      </p>
                      <p className="whitespace-pre-line break-words">{c.body}</p>
                      {c.reply ? (
                        <div className="rounded-[12px] bg-lilac/40 p-3">
                          <p className="label">Harsh replied</p>
                          <p className="mt-1 whitespace-pre-line">{c.reply}</p>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty text="You haven't commented yet. Every post ends with a comment box." href="/blog" cta="Read the blog" />
              )}
            </Card>
            <Card title="My requests">
              {me.requests.length ? (
                <ul className="grid gap-2">
                  {me.requests.map((r) => (
                    <Row key={r.id}>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{r.body}</span>
                        <span className="block text-sm">
                          {SECTION[r.kind]} · {r.votes} vote{r.votes === 1 ? "" : "s"} · {formatDate(r.created_at)}
                        </span>
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${r.status === "done" ? "bg-mint" : r.status === "planned" ? "bg-paleyellow" : "bg-indigo/10"}`}>
                        {{ pending: "Waiting for a check", open: "Open for votes", planned: "Planned", done: "Done", rejected: "Not taken up" }[r.status] ?? r.status}
                      </span>
                      {r.status === "done" && r.link ? (
                        <Link href={r.link} className="btn btn-main btn-sm">
                          Read it
                        </Link>
                      ) : null}
                    </Row>
                  ))}
                </ul>
              ) : (
                <Empty text="Ask for the next post, automation or template at the end of any section." href="/blog#request" cta="Make a request" />
              )}
            </Card>
          </div>
        );
      case "profile":
        return <ProfileForm me={me} onSaved={load} />;
      case "settings":
        return <SettingsPanel me={me} onSaved={load} />;
    }
  })();

  return (
    <div className="grid gap-6">
      {/* Top card */}
      <section className="flex flex-wrap items-center gap-5 rounded-[20px] border border-indigo/14 bg-white p-5 sm:p-6">
        <Avatar id={me.user.id} face={{ photo: me.profile.photo, avatar: me.profile.avatar, bg: me.profile.avatarBg }} size={96} ring />
        <div className="min-w-0 flex-1">
          <p className="h3 truncate">{me.profile.name || me.profile.displayName}</p>
          <p className="truncate font-semibold">{me.user.email}</p>
          {me.user.createdAt ? <p className="text-sm">Member since {new Date(me.user.createdAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-second btn-sm" onClick={() => pick("profile")}>
            Edit profile
          </button>
          <button
            type="button"
            className="btn btn-sm !bg-offwhite"
            onClick={async () => {
              await signOut();
              router.replace("/");
            }}
          >
            Sign out
          </button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <nav aria-label="Account" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1 lg:mx-0 lg:grid lg:gap-1 lg:overflow-visible lg:p-0">
            {TABS.map((t) => (
              <li key={t.id} className="shrink-0">
                <button
                  type="button"
                  aria-current={tab === t.id ? "page" : undefined}
                  onClick={() => pick(t.id)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-full px-4 text-left text-[0.95rem] font-bold lg:rounded-[14px] ${tab === t.id ? "bg-indigo text-white" : "bg-white hover:bg-white/70 lg:bg-transparent"}`}
                >
                  <Icon name={t.icon} size={17} />
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">{panel}</div>
      </div>
    </div>
  );
}
