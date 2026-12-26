"use client";
import { Numbers } from "./Numbers";
import { Ebooks, Masterclasses } from "./Masterclasses";
import { Coupons, HostApplications } from "./Shop";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import type { Kind } from "@/content/types";
import { ContentList } from "./ContentList";
import { DataTable } from "./DataTable";
import { MediaLibrary } from "./MediaLibrary";
import { Overview } from "./Overview";
import { SiteText } from "./SiteText";
import { Moderation } from "./Moderation";
import { PeopleTable } from "./PeopleTable";
import { Requests } from "./Requests";
import { ProfilePhotos } from "./ProfilePhotos";
import { PageEditor } from "./PageEditor";
import { StickerLibrary } from "./stickers/StickerLibrary";

type Role = "admin" | "editor";
type Tab = { id: string; label: string; admin?: boolean; group: string };

const TABS: Tab[] = [
  { id: "overview", label: "Overview", group: "Dashboard" },
  { id: "numbers", label: "Numbers and AI", admin: true, group: "Dashboard" },
  { id: "blog", label: "Posts", group: "Content" },
  { id: "automations", label: "Automations", group: "Content" },
  { id: "ai-edge", label: "AI in marketing", group: "Content" },
  { id: "templates", label: "Templates", group: "Content" },
  { id: "masterclasses", label: "Masterclasses", admin: true, group: "Shop" },
  { id: "ebooks", label: "E-books", admin: true, group: "Shop" },
  { id: "coupons", label: "Coupons", admin: true, group: "Shop" },
  { id: "hosts", label: "Host applications", admin: true, group: "Shop" },
  { id: "pages", label: "Page editor", group: "Site" },
  { id: "text", label: "Site text", group: "Site" },
  { id: "media", label: "Pictures", group: "Site" },
  { id: "stickers", label: "Stickers", group: "Site" },
  { id: "comments", label: "Comments", group: "People" },
  { id: "requests", label: "Requests", group: "People" },
  { id: "photos", label: "Profile pictures", group: "People" },
  { id: "searches", label: "Searches with no results", group: "People" },
  { id: "helpful", label: "Did this help?", group: "People" },
  { id: "people", label: "People and emails", admin: true, group: "People" },
  { id: "orders", label: "Orders", admin: true, group: "People" },
  { id: "calls", label: "Booked calls", admin: true, group: "People" },
  { id: "buff", label: "Buff AI questions", admin: true, group: "People" },
];

/** The admin dashboard: one place to change everything on the site. */
export function AdminApp() {
  const { session, ready, api } = useAuth();
  const [me, setMe] = useState<{ email: string; role: Role } | "denied" | null>(null);
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && TABS.some((x) => x.id === t)) setTab(t);
  }, []);

  useEffect(() => {
    if (!session) return;
    api("/api/admin/me")
      .then(async (r) => setMe(r.ok ? await r.json() : "denied"))
      .catch(() => setMe("denied"));
  }, [session, api]);

  const go = (id: string) => {
    setTab(id);
    window.history.replaceState(null, "", `/admin?tab=${id}`);
    window.scrollTo({ top: 0 });
  };

  if (!ready) return <p className="text-indigo/65">Loading…</p>;
  if (!session)
    return (
      <p className="text-indigo/65">
        <Link href="/signin?next=/admin" className="underline underline-offset-2">
          Sign in
        </Link>{" "}
        with your team email to open the dashboard.
      </p>
    );
  if (me === null) return <p className="text-indigo/65">Checking your access…</p>;
  if (me === "denied") return <p className="max-w-md text-indigo/65">This account ({session.user.email}) isn&apos;t on the team. Ask the site owner to add your email.</p>;

  const tabs = TABS.filter((t) => !t.admin || me.role === "admin");
  const groups = [...new Set(tabs.map((t) => t.group))];

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
      <nav aria-label="Dashboard sections" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <p className="mb-4 hidden text-xs text-indigo/65 lg:block">
          {me.email}
          <br />
          <span className="capitalize">{me.role}</span>
        </p>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:grid lg:gap-5 lg:overflow-visible">
          {groups.map((g) => (
            <div key={g} className="flex shrink-0 gap-2 lg:grid lg:gap-1">
              <span className="hidden text-xs text-indigo/65 lg:block">{g}</span>
              {tabs
                .filter((t) => t.group === g)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-current={tab === t.id ? "page" : undefined}
                    onClick={() => go(t.id)}
                    className={`adm-chip shrink-0 lg:w-full lg:justify-start ${tab === t.id ? "!bg-indigo !text-white !border-indigo" : ""}`}
                  >
                    {t.label}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </nav>

      <div className="min-w-0">
        {tab === "overview" ? <Overview go={go} role={me.role} /> : null}
        {tab === "numbers" && me.role === "admin" ? <Numbers /> : null}
        {tab === "masterclasses" && me.role === "admin" ? <Masterclasses /> : null}
        {tab === "ebooks" && me.role === "admin" ? <Ebooks /> : null}
        {tab === "coupons" && me.role === "admin" ? <Coupons /> : null}
        {tab === "hosts" && me.role === "admin" ? <HostApplications /> : null}
        {tab === "helpful" ? <DataTable what="helpful" /> : null}
        {(["blog", "automations", "ai-edge", "templates"] as Kind[]).includes(tab as Kind) ? <ContentList kind={tab as Kind} /> : null}
        {tab === "pages" ? <PageEditor /> : null}
        {tab === "text" ? <SiteText /> : null}
        {tab === "media" ? <MediaLibrary /> : null}
        {tab === "stickers" ? <StickerLibrary /> : null}
        {tab === "comments" ? (
          <div className="grid grid-cols-1 gap-5">
            <h2 className="text-[1.125rem] font-extrabold">Comments</h2>
            <Moderation />
          </div>
        ) : null}
        {tab === "people" && me.role === "admin" ? <PeopleTable /> : null}
        {tab === "requests" ? <Requests /> : null}
        {tab === "photos" ? <ProfilePhotos /> : null}
        {tab === "searches" ? <DataTable what="searches" /> : null}
        {tab === "orders" && me.role === "admin" ? <DataTable what="orders" /> : null}
        {tab === "calls" && me.role === "admin" ? <DataTable what="calls" /> : null}
        {tab === "buff" && me.role === "admin" ? <DataTable what="buff" /> : null}
      </div>
    </div>
  );
}
