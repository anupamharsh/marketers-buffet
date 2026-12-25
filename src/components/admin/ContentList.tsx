"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { KIND_PATH } from "@/content";
import { formatDate, formatPrice } from "@/lib/text";
import type { Kind } from "@/content/types";
import { toast } from "@/components/ui/Toaster";
import { fail, statusPill, useAdminApi, type Item } from "./kit";
import { ArticleEditor } from "./ArticleEditor";

const NAMES: Record<Kind, { plural: string; one: string }> = {
  blog: { plural: "Posts", one: "post" },
  automations: { plural: "Automations", one: "automation" },
  "ai-edge": { plural: "AI in marketing", one: "page" },
  templates: { plural: "Templates", one: "template" },
};

/** List + search + create/edit/duplicate/delete for one kind of content. */
export function ContentList({ kind }: { kind: Kind }) {
  const { call, send } = useAdminApi();
  const [rows, setRows] = useState<Item[] | null>(null);
  const [imported, setImported] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [edit, setEdit] = useState<{ slug: string | null; from?: string | null } | null>(null);
  const names = NAMES[kind];

  const load = useCallback(() => {
    call(`/api/admin/content?kind=${kind}`)
      .then((d) => {
        setRows(d.rows);
        setImported(d.imported);
      })
      .catch((e) => {
        setRows([]);
        fail(e);
      });
  }, [call, kind]);
  useEffect(() => {
    setRows(null);
    setEdit(null);
    load();
  }, [load]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => (filter === "all" || r.status === filter) && (!term || `${r.title} ${r.slug} ${r.sub}`.toLowerCase().includes(term)));
  }, [rows, q, filter]);

  if (edit) {
    return (
      <ArticleEditor
        key={`${edit.slug}-${edit.from}`}
        kind={kind}
        slug={edit.slug}
        from={edit.from}
        onClose={() => {
          setEdit(null);
          load();
        }}
        onSaved={load}
      />
    );
  }

  async function remove(r: Item) {
    if (!window.confirm(`Delete "${r.title}"? This can't be undone, and the page's address stops working.`)) return;
    try {
      await send("/api/admin/content", "DELETE", { kind, slug: r.slug });
      toast("Deleted.");
      load();
    } catch (e) {
      fail(e);
    }
  }

  async function importStarter() {
    try {
      await send("/api/admin/data", "POST", { action: "import", kind });
      toast("Imported. You can edit everything now.");
      load();
    } catch (e) {
      fail(e);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[1.125rem] font-extrabold">{names.plural}</h2>
        <button type="button" className="adm-btn" onClick={() => setEdit({ slug: null })}>
          + New {names.one}
        </button>
      </div>

      {!imported && rows?.length ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-indigo/12 bg-white p-4">
          <p className="max-w-xl text-sm text-indigo/65">These are the starter {names.plural.toLowerCase()} the site launched with. Import them to edit, hide or delete them. Nothing changes on the site until you do.</p>
          <button type="button" className="adm-btn adm-btn-quiet" onClick={importStarter}>
            Import to the dashboard
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <input type="search" className="adm-field max-w-xs" placeholder={`Search ${names.plural.toLowerCase()}`} aria-label={`Search ${names.plural.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />
        <div role="group" aria-label="Filter by status" className="flex gap-2">
          {(["all", "published", "draft"] as const).map((f) => (
            <button key={f} type="button" className="adm-chip !min-h-9 capitalize" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {rows === null ? (
        <p className="text-indigo/65">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">{rows.length ? "Nothing matches." : `No ${names.plural.toLowerCase()} yet. Add the first one.`}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {shown.map((r) => (
            <li key={r.slug} className="flex flex-wrap items-center gap-3 rounded-[14px] border border-indigo/12 bg-white p-4">
              <span className="min-w-0 flex-1">
                <button type="button" className="block max-w-full truncate text-left font-medium hover:underline" onClick={() => setEdit({ slug: r.slug })}>
                  {r.title}
                </button>
                <span className="block truncate text-sm text-indigo/65">
                  {[r.sub, r.date ? formatDate(r.date) : "", kind === "templates" ? (r.price ? formatPrice(r.price) : "Free") : ""].filter(Boolean).join(" · ")}
                </span>
              </span>
              {statusPill(r.status, r.publishAt)}
              {r.changes ? <span className="adm-pill ml-1 bg-pink">Changes not live</span> : null}
              <span className="flex flex-wrap gap-2">
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setEdit({ slug: r.slug })}>
                  Edit
                </button>
                {r.status === "published" ? (
                  <Link href={`${KIND_PATH[kind]}/${r.slug}`} target="_blank" className="adm-btn adm-btn-quiet">
                    View
                  </Link>
                ) : null}
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setEdit({ slug: null, from: r.slug })}>
                  Duplicate
                </button>
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => remove(r)}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
