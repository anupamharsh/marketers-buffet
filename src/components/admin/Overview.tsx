"use client";
import { useEffect, useState } from "react";
import { formatDate } from "@/lib/text";
import { fail, Panel, useAdminApi, type Item } from "./kit";

const KIND_LABEL: Record<string, string> = { blog: "Posts", automations: "Automations", "ai-edge": "AI in marketing", templates: "Templates" };

function Stat({ label, value, onClick }: { label: string; value: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="block text-sm text-indigo/65">{label}</span>
      <span className="text-[1.4rem] font-extrabold tracking-[-0.02em] mt-1 block">{value}</span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="rounded-[14px] border border-indigo/12 bg-white p-5 text-left hover:border-indigo/30">
      {inner}
    </button>
  ) : (
    <div className="rounded-[14px] border border-indigo/12 bg-white p-5">{inner}</div>
  );
}

export function Overview({ go, role }: { go: (tab: string) => void; role: "admin" | "editor" }) {
  const { call } = useAdminApi();
  const [d, setD] = useState<Item | null>(null);
  useEffect(() => {
    call("/api/admin/data?what=overview").then(setD).catch((e) => {
      fail(e);
      setD({ stats: {}, content: [], recent: [] });
    });
  }, [call]);
  if (!d) return <p className="text-indigo/65">Loading…</p>;
  const s = d.stats || {};
  const count = (kind: string, status: string) => Number((d.content as Item[]).find((c) => c.kind === kind && c.status === status)?.n ?? 0);

  return (
    <div className="grid grid-cols-1 gap-6">
      <div>
        <h2 className="text-[1.125rem] font-extrabold">Overview</h2>
        <p className="mt-1 text-sm text-indigo/65">{role === "admin" ? "You're an admin: you can change everything." : "You're an editor: you can edit content, text and comments."}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Comments waiting" value={s.pending_comments ?? "0"} onClick={() => go("comments")} />
        {role === "admin" ? (
          <>
            <Stat label="On the newsletter" value={s.subscribers ?? "0"} onClick={() => go("people")} />
            <Stat label="People (all emails)" value={s.people ?? "0"} onClick={() => go("people")} />
            <Stat label="New people, last 7 days" value={s.new_subscribers ?? "0"} onClick={() => go("people")} />
            <Stat label="Paid orders" value={s.paid_orders ?? "0"} onClick={() => go("orders")} />
            <Stat label="Revenue" value={`₹${Number(s.revenue ?? 0).toLocaleString("en-IN")}`} />
            <Stat label="Free downloads" value={s.downloads ?? "0"} />
            <Stat label="Upcoming calls" value={s.upcoming_calls ?? "0"} onClick={() => go("calls")} />
            <Stat label="Buff AI answers this month" value={s.buff_month ?? "0"} onClick={() => go("buff")} />
          </>
        ) : null}
      </div>

      <Panel title="Your content">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {Object.entries(KIND_LABEL).map(([kind, label]) => (
            <li key={kind}>
              <button type="button" onClick={() => go(kind)} className="flex w-full items-center justify-between rounded-xl border border-indigo/12 p-3 text-left hover:border-indigo/30">
                <span className="font-medium">{label}</span>
                <span className="text-sm text-indigo/65">
                  {count(kind, "published")} published · {count(kind, "draft")} drafts
                </span>
              </button>
            </li>
          ))}
        </ul>
        {(d.content as Item[]).length === 0 ? <p className="mt-4 text-sm text-indigo/65">The site is showing its starter content. Open any section and import it, or just add something new.</p> : null}
      </Panel>

      {(d.recent as Item[]).length ? (
        <Panel title="Latest paid orders">
          <ul className="grid grid-cols-1 gap-2 text-sm">
            {(d.recent as Item[]).map((o) => (
              <li key={o.order_id} className="flex flex-wrap justify-between gap-2 border-b border-indigo/12 pb-2 last:border-0">
                <span className="">{o.items}</span>
                <span className="text-indigo/65">
                  ₹{Number(o.rupees).toLocaleString("en-IN")} · {o.email} · {o.paid_at ? formatDate(o.paid_at) : ""}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <Panel title="Quick help">
        <ul className="grid grid-cols-1 gap-2 text-sm text-indigo/65">
          <li>
            <strong className="">Write something new:</strong> open Posts, Automations, AI in marketing or Templates and click New.
          </li>
          <li>
            <strong className="">Change words on the site:</strong> open Site text. Homepage lines, your story, contact details and the legal pages are all there.
          </li>
          <li>
            <strong className="">Drafts and scheduling:</strong> a draft is only visible here. Set &quot;Go live at&quot; to publish later.
          </li>
          <li>
            <strong className="">Changes appear:</strong> within a minute of saving (up to 5 minutes for scheduled items).
          </li>
        </ul>
      </Panel>
    </div>
  );
}
