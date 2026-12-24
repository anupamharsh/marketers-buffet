"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { authConfigured } from "@/lib/supabase-browser";
import type { Kind } from "@/content/types";
import { formatDate, formatPrice } from "@/lib/text";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";
import { useForYou } from "@/lib/for-you-store";
import { GOALS, STAGES, TIMES, TOPICS, answered } from "@/content/for-you";

type Me = {
  user: { email: string | null };
  profile: { name: string; position: string; company: string; newsletter: boolean };
  bookmarks: { kind: Kind; slug: string; created_at: string }[];
  purchases: { kind: "template" | "sticker_pack"; slug: string; name: string | null; amount: number; paid_at: string; razorpay_order_id: string }[];
  downloads: { template_slug: string; created_at: string }[];
  views: { kind: Kind; slug: string; viewed_at: string }[];
  calls: { uid: string; title: string | null; start_at: string | null; end_at: string | null; status: string }[];
  items: Record<string, { label: string; title: string; sub: string; href: string }>;
  templates: Record<string, { name: string; price: number | null }>;
};

const TABS = [
  { id: "saved", label: "Saved" },
  { id: "purchases", label: "My purchases" },
  { id: "downloads", label: "My downloads" },
  { id: "calls", label: "My calls" },
  { id: "viewed", label: "Recently viewed" },
  { id: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[22px] border-[3px] border-indigo bg-white p-8 text-center">{children}</p>;
}

function Row({ children }: { children: React.ReactNode }) {
  return <li className="flex flex-wrap items-center gap-3 rounded-[22px] border-[3px] border-indigo bg-white p-4">{children}</li>;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });

export function Account() {
  const router = useRouter();
  const { session, ready, api, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>("saved");
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && TABS.some((x) => x.id === t)) setTab(t as Tab);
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
  };

  async function redownload(slug: string, kind: "template" | "sticker_pack" = "template") {
    const r = await api("/api/me/download", { method: "POST", body: JSON.stringify({ slug, kind }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.links?.length) return toast(d.message || "Couldn't get the file. Try again.");
    window.location.assign(d.links[0].url);
  }

  if (!authConfigured()) return <Empty>Accounts aren&apos;t switched on yet. Check back soon.</Empty>;
  if (!ready || !session) return <p className="text-indigo/80">Loading…</p>;

  const now = Date.now();
  const calls = me?.calls ?? [];
  const upcoming = calls.filter((c) => c.start_at && new Date(c.start_at).getTime() >= now).reverse();
  const past = calls.filter((c) => !c.start_at || new Date(c.start_at).getTime() < now);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-indigo/80">
          Signed in as <span className="font-semibold">{session.user.email}</span>
        </p>
        <button
          type="button"
          className="btn btn-second btn-sm"
          onClick={async () => {
            await signOut();
            router.replace("/");
          }}
        >
          Sign out
        </button>
      </div>

      <div role="tablist" aria-label="Account sections" className="no-scrollbar -mx-1 mt-8 flex gap-2 overflow-x-auto px-1 py-1">
        {TABS.map((t) => (
          <button key={t.id} id={`tab-${t.id}`} role="tab" type="button" aria-selected={tab === t.id} aria-controls="account-panel" aria-pressed={tab === t.id} className="pill shrink-0" onClick={() => pick(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div id="account-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-8">
        {err ? (
          <Empty>{err}</Empty>
        ) : !me ? (
          <p className="text-indigo/80">Loading…</p>
        ) : tab === "saved" ? (
          <ItemList lookup={me.items} items={me.bookmarks.map((b) => ({ kind: b.kind, slug: b.slug, at: b.created_at }))} empty="Nothing saved yet. Tap the bookmark on any card to keep it here." />
        ) : tab === "viewed" ? (
          <ItemList lookup={me.items} items={me.views.map((v) => ({ kind: v.kind, slug: v.slug, at: v.viewed_at }))} empty="Pages you read while signed in show up here." />
        ) : tab === "purchases" ? (
          me.purchases.length ? (
            <ul className="grid gap-3">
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
                        {formatPrice(p.amount / 100)} · {p.paid_at ? formatDate(p.paid_at) : ""} · Order {p.razorpay_order_id}
                      </span>
                    </span>
                    <button type="button" className="btn btn-main btn-sm" onClick={() => redownload(p.slug, p.kind)}>
                      Download
                    </button>
                  </Row>
                );
              })}
            </ul>
          ) : (
            <Empty>
              No purchases yet. Browse <Link href="/templates" className="link">templates</Link> or <Link href="/stickers" className="link">sticker packs</Link>.
            </Empty>
          )
        ) : tab === "downloads" ? (
          me.downloads.length ? (
            <ul className="grid gap-3">
              {me.downloads.map((d, i) => {
                const t = me.templates[d.template_slug];
                return (
                  <Row key={`${d.template_slug}-${i}`}>
                    <span className="min-w-0 flex-1">
                      <Link href={`/templates/${d.template_slug}`} className="link font-semibold">
                        {t?.name ?? d.template_slug}
                      </Link>
                      <span className="block text-sm">{formatDate(d.created_at)}</span>
                    </span>
                    <button type="button" className="btn btn-second btn-sm" onClick={() => redownload(d.template_slug)}>
                      Download again
                    </button>
                  </Row>
                );
              })}
            </ul>
          ) : (
            <Empty>Free templates you download show up here.</Empty>
          )
        ) : tab === "calls" ? (
          calls.length ? (
            <div className="grid gap-8">
              {[
                { h: "Upcoming", list: upcoming },
                { h: "Past", list: past },
              ].map((g) =>
                g.list.length ? (
                  <section key={g.h}>
                    <h2 className="label mb-3">{g.h}</h2>
                    <ul className="grid gap-3">
                      {g.list.map((c) => (
                        <Row key={c.uid}>
                          <span className="grid h-10 w-10 place-items-center rounded-full bg-lilac/25 text-indigo">
                            <Icon name="user" size={18} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{c.title || "Call"}</span>
                            <span className="block text-sm">{c.start_at ? `${formatDate(c.start_at)} · ${time(c.start_at)}` : "Time to be confirmed"}</span>
                          </span>
                        </Row>
                      ))}
                    </ul>
                  </section>
                ) : null,
              )}
            </div>
          ) : (
            <Empty>
              No calls yet. <Link href="/book-a-call" className="link">Book a free intro call</Link>. Book with this email and it shows here.
            </Empty>
          )
        ) : (
          <Settings me={me} onSaved={load} />
        )}
      </div>
    </div>
  );
}

function ItemList({ items, empty, lookup }: { items: { kind: Kind; slug: string; at: string }[]; empty: string; lookup: Me["items"] }) {
  const rows = items.map((i) => ({ ...i, item: lookup[`${i.kind}:${i.slug}`] })).filter((i) => i.item);
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <Row key={`${r.kind}:${r.slug}`}>
          <span className="pill pill-sm !bg-lilac">{r.item!.label}</span>
          <span className="min-w-0 flex-1">
            <Link href={r.item!.href} className="link font-semibold">
              {r.item!.title}
            </Link>
            <span className="block truncate text-sm">{r.item!.sub}</span>
          </span>
          <span className="text-xs">{formatDate(r.at)}</span>
        </Row>
      ))}
    </ul>
  );
}

function Settings({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const { api } = useAuth();
  const [f, setF] = useState(me.profile);
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/me", { method: "PUT", body: JSON.stringify(f) });
    setBusy(false);
    if (!r.ok) return toast("Couldn't save. Try again.");
    toast("Saved.");
    onSaved();
  }
  return (
    <>
    <form onSubmit={save} className="grid max-w-xl gap-4 rounded-[22px] border-[3px] border-indigo bg-white p-6">
      <p className="text-sm">Used to fill in your comments automatically.</p>
      {(["name", "position", "company"] as const).map((k) => (
        <label key={k} className="grid gap-1.5 text-sm font-medium capitalize">
          {k}
          <input className="field" value={f[k]} maxLength={60} onChange={(e) => setF({ ...f, [k]: e.target.value })} autoComplete={k === "name" ? "name" : k === "company" ? "organization" : "organization-title"} />
        </label>
      ))}
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[18px] border-2 border-indigo/15 bg-white px-4 py-2.5">
        <span>
          <span className="block text-sm font-semibold">Newsletter</span>
          <span className="block text-xs">What moved in marketing, every two weeks.</span>
        </span>
        <input type="checkbox" role="switch" checked={f.newsletter} onChange={(e) => setF({ ...f, newsletter: e.target.checked })} className="h-5 w-5 accent-[#1a0b4b]" />
      </label>
      <button type="submit" className="btn btn-main justify-self-start" disabled={busy}>
        {busy ? "Saving…" : "Save settings"}
      </button>
    </form>
    <ForYouSummary />
    </>
  );
}

/** For you answers on the profile, with Change and Forget (HANDOFF.md "Privacy"). */
function ForYouSummary() {
  const { ready, answers, forget } = useForYou();
  const [busy, setBusy] = useState(false);
  if (!ready) return null;
  const parts = answers && answered(answers)
    ? [
        STAGES.find((x) => x.id === answers.stage)?.label,
        answers.topics.map((t) => TOPICS.find((x) => x.id === t)?.label).join(", "),
        GOALS.find((x) => x.id === answers.goal)?.label,
        TIMES.find((x) => x.id === answers.time)?.label,
        answers.stuck ? `Stuck on: "${answers.stuck}"` : "",
      ].filter(Boolean)
    : [];
  return (
    <section aria-labelledby="fy-title" className="mt-6 grid max-w-xl gap-3 rounded-[22px] border-[3px] border-indigo bg-white p-6">
      <h2 id="fy-title" className="h4">
        For you answers
      </h2>
      {parts.length ? (
        <ul className="grid gap-1 text-[0.95rem]">
          {parts.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      ) : (
        <p className="text-[0.95rem]">No answers saved. They only decide what we show you first.</p>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/for-you" className="btn btn-second btn-sm">
          {parts.length ? "See my picks" : "Answer the questions"}
        </Link>
        {parts.length ? (
          <button
            type="button"
            className="link text-[0.95rem]"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await forget();
                toast("Done. Your answers are gone.");
              } catch (e) {
                toast((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Forget my answers
          </button>
        ) : null}
      </div>
    </section>
  );
}
