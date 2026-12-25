"use client";
import { useCallback, useEffect, useState } from "react";
import { KIND_PATH } from "@/content";
import type { Kind } from "@/content/types";
import { formatDate } from "@/lib/text";
import { toast } from "@/components/ui/Toaster";
import { fail, useAdminApi, type Item } from "./kit";

const TABS = [
  { id: "pending", label: "New" },
  { id: "open", label: "Showing" },
  { id: "planned", label: "Planned" },
  { id: "done", label: "Done" },
  { id: "rejected", label: "Rejected" },
];
const SECTION: Record<Kind, string> = { blog: "Blog", automations: "Automations", "ai-edge": "AI in Marketing", templates: "Templates" };

/** What visitors asked for, by section and votes. Show it (so others can vote), mark Planned or Done with a link. */
export function Requests() {
  const { call, send } = useAdminApi();
  const [status, setStatus] = useState("pending");
  const [list, setList] = useState<Item[] | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    setList(null);
    call(`/api/admin/requests?status=${status}`)
      .then((d) => setList(d.requests))
      .catch((e) => {
        setList([]);
        fail(e);
      });
  }, [call, status]);
  useEffect(load, [load]);
  async function act(id: string, action: string) {
    if (action === "delete" && !window.confirm("Delete this request for good?")) return;
    try {
      await send("/api/admin/requests", "POST", { id, action, link: links[id] });
      toast({ open: "Showing on the site.", planned: "Marked Planned.", done: "Marked Done.", rejected: "Rejected.", delete: "Deleted." }[action] ?? "Saved.");
      setList((l) => (l ? l.filter((x) => x.id !== id) : l));
    } catch (e) {
      fail(e);
    }
  }
  return (
    <div className="grid grid-cols-1 gap-5">
      <div>
        <h2 className="text-[1.125rem] font-extrabold">Requests</h2>
        <p className="mt-1 max-w-2xl text-sm text-indigo/65">From the request box at the end of each section. New ones show on the site only after you click Show. Visitors can then vote for them. Mark Done with a link to the finished piece.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" className="adm-chip" aria-pressed={status === t.id} onClick={() => setStatus(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {list === null ? (
        <p className="text-indigo/65">Loading…</p>
      ) : list.length === 0 ? (
        <p className="rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">Nothing here.</p>
      ) : (
        <ul className="grid gap-3">
          {list.map((r) => (
            <li key={r.id} className="grid gap-3 rounded-[14px] border border-indigo/12 bg-white p-4">
              <p className="text-sm text-indigo/65">
                {SECTION[r.kind as Kind]} · {r.votes} vote{r.votes === 1 ? "" : "s"} · {formatDate(String(r.created_at))}
                {r.name ? ` · ${r.name}` : ""}
              </p>
              <p className="font-semibold">{r.body}</p>
              <div className="flex flex-wrap items-center gap-2">
                {status !== "open" ? (
                  <button type="button" className="adm-btn adm-btn-quiet" onClick={() => act(r.id, "open")}>
                    Show
                  </button>
                ) : null}
                {status !== "planned" ? (
                  <button type="button" className="adm-btn adm-btn-quiet" onClick={() => act(r.id, "planned")}>
                    Planned
                  </button>
                ) : null}
                <input className="adm-field !min-h-10 max-w-xs" placeholder={`Link, for example ${KIND_PATH[r.kind as Kind]}/…`} aria-label="Link to the finished piece" value={links[r.id] ?? r.link ?? ""} onChange={(e) => setLinks((l) => ({ ...l, [r.id]: e.target.value }))} />
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => act(r.id, "done")}>
                  Done
                </button>
                {status !== "rejected" ? (
                  <button type="button" className="adm-btn adm-btn-quiet" onClick={() => act(r.id, "rejected")}>
                    Reject
                  </button>
                ) : null}
                <button type="button" className="adm-btn adm-btn-danger" onClick={() => act(r.id, "delete")}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
