"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { KIND_PATH } from "@/content";
import type { Kind } from "@/content/types";
import { formatDate } from "@/lib/text";
import { toast } from "@/components/ui/Toaster";

type C = { id: string; kind: Kind; slug: string; name: string; position: string | null; company: string | null; body: string; status: string; reply: string | null; created_at: string };
const STATUSES = ["pending", "approved", "rejected"] as const;

/** Comment approval queue. Access is checked on the server (ADMIN_EMAILS). */
export function Moderation() {
  const { session, ready, api } = useAuth();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("pending");
  const [list, setList] = useState<C[] | null>(null);
  const [denied, setDenied] = useState(false);

  const load = useCallback(() => {
    if (!session) return;
    setList(null);
    api(`/api/admin/comments?status=${status}`)
      .then(async (r) => {
        if (r.status === 403) return setDenied(true);
        const d = await r.json();
        setList(d.comments ?? []);
      })
      .catch(() => setList([]));
  }, [session, api, status]);
  useEffect(load, [load]);

  async function act(id: string, action: "approve" | "reject" | "delete" | "block") {
    if ((action === "delete" || action === "block") && !window.confirm(action === "block" ? "Block this commenter from all forms and reject their pending comments?" : "Delete this comment for good?")) return;
    const r = await api("/api/admin/comments", { method: "POST", body: JSON.stringify({ id, action }) });
    if (!r.ok) return toast("That didn't work. Try again.");
    setList((l) => (l ? l.filter((c) => c.id !== id) : l));
    toast({ approve: "Approved. It's live.", reject: "Rejected.", delete: "Deleted.", block: "Blocked." }[action]);
  }

  if (!ready) return <p className="text-indigo/65">Loading…</p>;
  if (!session)
    return (
      <p className="text-indigo/65">
        <Link href="/signin?next=/admin" className="underline underline-offset-2">
          Sign in
        </Link>{" "}
        with an admin email.
      </p>
    );
  if (denied) return <p className="text-indigo/65">This account isn&apos;t an admin.</p>;

  return (
    <div>
      <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button key={s} type="button" className="adm-chip capitalize" aria-pressed={status === s} onClick={() => setStatus(s)}>
            {s}
          </button>
        ))}
      </div>
      {list === null ? (
        <p className="mt-8 text-indigo/65">Loading…</p>
      ) : list.length === 0 ? (
        <p className="mt-8 rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">Nothing {status}.</p>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-3">
          {list.map((c) => (
            <li key={c.id} className="rounded-[14px] border border-indigo/12 bg-white p-5">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold">{c.name}</span>
                <span className="text-indigo/65">{[c.position, c.company].filter(Boolean).join(" · ")}</span>
                <span className="ml-auto text-indigo/65">{formatDate(c.created_at)}</span>
              </p>
              <p className="mt-1 text-xs">
                <Link href={c.slug === "index" ? KIND_PATH[c.kind] : `${KIND_PATH[c.kind]}/${c.slug}`} className="link text-indigo/65" target="_blank">
                  {c.slug === "index" ? KIND_PATH[c.kind] : `${KIND_PATH[c.kind]}/${c.slug}`}
                </Link>
              </p>
              <p className="mt-3 whitespace-pre-line break-words">{c.body}</p>
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const reply = String(new FormData(e.currentTarget).get("reply") || "");
                  const r = await api("/api/admin/comments", { method: "POST", body: JSON.stringify({ id: c.id, action: "reply", reply }) });
                  toast(r.ok ? (reply.trim() ? "Reply saved. It shows under the comment." : "Reply removed.") : "That didn't work. Try again.");
                }}
              >
                <textarea name="reply" className="adm-field !min-h-[44px] flex-1" rows={1} maxLength={2000} defaultValue={c.reply ?? ""} placeholder="Reply (shows under the comment, as Harsh)" aria-label="Reply" />
                <button type="submit" className="adm-btn adm-btn-quiet shrink-0">
                  Save reply
                </button>
              </form>
              <div className="mt-4 flex flex-wrap gap-2">
                {c.status !== "approved" ? (
                  <button type="button" className="adm-btn" onClick={() => act(c.id, "approve")}>
                    Approve
                  </button>
                ) : null}
                {c.status !== "rejected" ? (
                  <button type="button" className="adm-btn adm-btn-quiet" onClick={() => act(c.id, "reject")}>
                    {c.status === "approved" ? "Hide" : "Reject"}
                  </button>
                ) : null}
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => act(c.id, "delete")}>
                  Delete
                </button>
                <button type="button" className="adm-btn adm-btn-danger" onClick={() => act(c.id, "block")}>
                  Block commenter
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
