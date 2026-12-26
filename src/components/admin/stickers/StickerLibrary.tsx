"use client";
/* eslint-disable @next/next/no-img-element, @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { AI_TAGS, BLOG_TAGS, TEMPLATE_TYPES } from "@/content/types";
import { formatDate } from "@/lib/text";
import { toast } from "@/components/ui/Toaster";
import { fail, useAdminApi } from "../kit";
import { StickerUpload, useStickerFile, useStickerLib, type AdminSticker } from "./lib";

/*
 * Stickers (sticker handoff): the library, the bin, rules for many posts, and the numbers.
 * Editors can upload and rename; replacing, deleting and rules are for the owner.
 */

const KIND_LABEL = { blog: "Blog", automations: "Automations", "ai-edge": "AI in Marketing", templates: "Templates" } as const;
const CATS: Record<string, readonly string[]> = { blog: BLOG_TAGS, "ai-edge": AI_TAGS, templates: TEMPLATE_TYPES, automations: [] };

function Card({ s, owner, onChanged }: { s: AdminSticker; owner: boolean; onChanged: () => void }) {
  const { send } = useAdminApi();
  const put = useStickerFile();
  const [f, setF] = useState({ name: s.name, words: s.words, tags: s.tags.join(", ") });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const act = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    try {
      await send("/api/admin/stickers", "POST", { id: s.id, ...body });
      toast(msg);
      onChanged();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const dirty = f.name !== s.name || f.words !== s.words || f.tags !== s.tags.join(", ");
  return (
    <li className="grid content-start gap-2 rounded-[14px] border border-indigo/12 bg-white p-3">
      <img src={s.src} alt="" loading="lazy" className="aspect-square w-full rounded-[10px] bg-offwhite object-contain p-2" />
      <p className="truncate text-sm font-extrabold">{s.name}</p>
      <p className="text-xs text-indigo/65">
        {s.used.length ? `Used in ${s.used.length} place${s.used.length === 1 ? "" : "s"}` : "Not used yet"} · {s.views} views{s.taps ? ` · ${s.taps} taps` : ""}
      </p>
      <button type="button" className="adm-btn adm-btn-quiet !min-h-8 text-xs" onClick={() => setOpen((v) => !v)}>
        {open ? "Close" : "Edit"}
      </button>
      {open ? (
        <div className="grid gap-2">
          <input className="adm-field !min-h-9 text-sm" value={f.name} maxLength={80} aria-label="Name" onChange={(e) => setF({ ...f, name: e.target.value })} />
          <textarea className="adm-field !min-h-16 text-sm" value={f.words} maxLength={300} aria-label="Words on the sticker" onChange={(e) => setF({ ...f, words: e.target.value })} />
          <input className="adm-field !min-h-9 text-sm" value={f.tags} maxLength={200} aria-label="Tags" placeholder="Tags" onChange={(e) => setF({ ...f, tags: e.target.value })} />
          <button type="button" className="adm-btn !min-h-9 text-sm" disabled={!dirty || busy} onClick={() => act({ action: "update", ...f, tags: f.tags.split(",") }, "Saved.")}>
            Save
          </button>
          {s.used.length ? (
            <ul className="grid gap-0.5 text-xs">
              {s.used.map((u) => {
                const spot = s.spots?.find((x) => x.page === u.href);
                return (
                  <li key={u.href + u.label}>
                    <a href={u.href} target="_blank" rel="noopener" className="underline">
                      {u.label}
                    </a>
                    {spot ? (
                      <span className="block text-indigo/70">
                        Readers who reach it: {spot.before === null ? "no data before" : `${spot.before}% before`} → {spot.after === null ? "no data yet" : `${spot.after}% since ${spot.since}`}
                        {spot.readersAfter && spot.readersAfter < 30 ? " (early: under 30 readers)" : ""}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {owner ? (
            <>
              <label className={`adm-btn adm-btn-quiet !min-h-9 cursor-pointer text-sm ${busy ? "pointer-events-none opacity-60" : ""}`}>
                Replace file
                <input
                  type="file"
                  accept="image/png,image/webp,image/gif,image/svg+xml"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (!window.confirm(`Swap the picture everywhere "${s.name}" is used (${s.used.length} place${s.used.length === 1 ? "" : "s"})? Size, position, link and dates stay the same.`)) return;
                    try {
                      setBusy(true);
                      await act({ action: "replace", ...(await put(file)) }, "Replaced everywhere. Live within a minute.");
                    } catch (x) {
                      fail(x);
                      setBusy(false);
                    }
                  }}
                />
              </label>
              {s.versions.length ? (
                <div className="grid gap-1">
                  <p className="text-xs font-bold">Earlier files</p>
                  <div className="flex flex-wrap gap-1.5">
                    {s.versions.map((v) => (
                      <button key={v.at} type="button" title={`Restore the file from ${formatDate(v.at)}`} className="h-11 w-11 rounded-[8px] bg-offwhite p-1 hover:ring-2 hover:ring-blue" onClick={() => window.confirm("Use this earlier file everywhere again?") && act({ action: "version", at: v.at }, "Restored.")}>
                        <img src={v.src} alt="" className="h-full w-full object-contain" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                className="adm-btn adm-btn-danger !min-h-9 text-sm"
                onClick={() => {
                  const where = s.used.length ? `It's used in:\n- ${s.used.map((u) => u.label).join("\n- ")}\n\nThose places will stop showing it. ` : "";
                  if (window.confirm(`${where}Move "${s.name}" to the bin? You can bring it back for 30 days.`)) void act({ action: "delete" }, "Moved to the bin.");
                }}
              >
                Delete
              </button>
            </>
          ) : (
            <p className="text-xs text-indigo/65">To replace or delete, ask the owner.</p>
          )}
        </div>
      ) : null}
    </li>
  );
}

function Rules({ list, stickers, onChanged }: { list: any[]; stickers: AdminSticker[]; onChanged: () => void }) {
  const { send } = useAdminApi();
  const blank = { sticker_id: "", kind: "blog", category: "", slugs: "", place: "p:4", look: { side: "right", w: 220, tilt: 4, move: "pop" }, date_from: "", date_until: "" };
  const [f, setF] = useState<any>(blank);
  const [count, setCount] = useState<number | null>(null);
  const body = () => ({ ...f, slugs: String(f.slugs).split(",").map((x: string) => x.trim()).filter(Boolean) });
  useEffect(() => {
    setCount(null);
    const t = setTimeout(() => {
      send<{ count: number }>("/api/admin/stickers", "POST", { action: "rule-count", ...body() })
        .then((r) => setCount(r.count))
        .catch(() => setCount(null));
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.kind, f.category, f.slugs, f.place]);
  return (
    <div className="grid gap-4">
      <div>
        <h3 className="text-[1.05rem] font-extrabold">Rules: one sticker on many posts</h3>
        <p className="mt-1 text-sm text-indigo/65">A sticker placed by hand near the same spot wins. Posts can opt out with one switch in their settings. Posts shorter than the chosen paragraph show nothing.</p>
      </div>
      {list.length ? (
        <ul className="grid gap-2">
          {list.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-[12px] border border-indigo/12 bg-white p-3 text-sm">
              <img src={r.src} alt="" className="h-10 w-10 object-contain" />
              <span className="min-w-0 flex-1">
                <b>{r.sticker_name}</b> on {r.slugs?.length ? `${r.slugs.length} picked` : "all"} {KIND_LABEL[r.kind as keyof typeof KIND_LABEL]} pages{r.category ? ` (${r.category})` : ""}, {r.place === "end" ? "at the end" : r.place === "quote" ? "after the first quote" : `after paragraph ${r.place.slice(2)}`}
                {r.date_until ? `, until ${formatDate(r.date_until)}` : ""}
              </span>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => setF({ ...r, slugs: (r.slugs ?? []).join(", "), category: r.category ?? "", date_from: r.date_from ?? "", date_until: r.date_until ?? "" })}>
                Edit
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-danger !min-h-9"
                onClick={async () => {
                  if (!window.confirm("Remove this rule? The sticker leaves those posts.")) return;
                  await send("/api/admin/stickers", "POST", { action: "rule-delete", id: r.id }).catch(fail);
                  onChanged();
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid gap-3 rounded-[14px] border border-indigo/12 bg-white p-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">
          Sticker
          <select className="adm-field" value={f.sticker_id} onChange={(e) => setF({ ...f, sticker_id: e.target.value })}>
            <option value="">Pick one</option>
            {stickers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Pages
          <select className="adm-field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value, category: "" })}>
            {Object.entries(KIND_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                All {l} pages
              </option>
            ))}
          </select>
        </label>
        {CATS[f.kind]?.length ? (
          <label className="grid gap-1 text-sm font-semibold">
            Only one category
            <select className="adm-field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              <option value="">Every category</option>
              {CATS[f.kind].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="grid gap-1 text-sm font-semibold">
          Or a picked list (addresses, comma between)
          <input className="adm-field" value={f.slugs} placeholder="why-now, the-case-for-the-ugly-ad" onChange={(e) => setF({ ...f, slugs: e.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Place
          <select className="adm-field" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })}>
            {Array.from({ length: 20 }, (_, i) => (
              <option key={i} value={`p:${i + 1}`}>
                After paragraph {i + 1}
              </option>
            ))}
            <option value="quote">After the first quote box</option>
            <option value="end">At the end</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Where it sits
          <select className="adm-field" value={f.look.side} onChange={(e) => setF({ ...f, look: { ...f.look, side: e.target.value } })}>
            <option value="right">Beside the text, right</option>
            <option value="left">Beside the text, left</option>
            <option value="between">Between paragraphs</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Width: {f.look.w}px
          <input type="range" min={80} max={280} value={f.look.w} onChange={(e) => setF({ ...f, look: { ...f.look, w: Number(e.target.value) } })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Movement
          <select className="adm-field" value={f.look.move} onChange={(e) => setF({ ...f, look: { ...f.look, move: e.target.value } })}>
            <option value="pop">Pops in once</option>
            <option value="wobble">Wobbles on hover</option>
            <option value="still">Still</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          From
          <input type="date" className="adm-field" value={f.date_from} onChange={(e) => setF({ ...f, date_from: e.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Until
          <input type="date" className="adm-field" value={f.date_until} onChange={(e) => setF({ ...f, date_until: e.target.value })} />
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button
            type="button"
            className="adm-btn"
            disabled={!f.sticker_id}
            onClick={async () => {
              if (count !== null && !window.confirm(`This rule changes ${count} live page${count === 1 ? "" : "s"}. Save it?`)) return;
              try {
                await send("/api/admin/stickers", "POST", { action: "rule-save", ...body() });
                toast("Rule saved. Live within a minute.");
                setF(blank);
                onChanged();
              } catch (e) {
                fail(e);
              }
            }}
          >
            {f.id ? "Save rule" : "Add rule"}
          </button>
          {f.id ? (
            <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setF(blank)}>
              Cancel
            </button>
          ) : null}
          <span className="text-sm font-semibold">{count === null ? "Counting…" : `Changes ${count} live page${count === 1 ? "" : "s"} now.`}</span>
        </div>
      </div>
    </div>
  );
}

export function StickerLibrary() {
  const { call } = useAdminApi();
  const { lib, reload } = useStickerLib();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"new" | "used" | "unused" | "views">("new");
  const [bin, setBin] = useState<AdminSticker[] | null>(null);
  const owner = lib?.role === "admin";
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    let l = (lib?.list ?? []).filter((s) => !t || `${s.name} ${s.words} ${s.tags.join(" ")}`.toLowerCase().includes(t));
    if (sort === "unused") l = l.filter((s) => !s.used.length);
    if (sort === "used") l = [...l].sort((a, b) => b.used.length - a.used.length);
    if (sort === "views") l = [...l].sort((a, b) => b.views - a.views);
    return l;
  }, [lib, q, sort]);
  const loadBin = () =>
    call<{ stickers: AdminSticker[] }>("/api/admin/stickers?bin=1")
      .then((d) => setBin(d.stickers))
      .catch(fail);
  const { send } = useAdminApi();
  return (
    <div className="grid grid-cols-1 gap-6">
      <div>
        <h2 className="text-[1.125rem] font-extrabold">Stickers</h2>
        <p className="mt-1 max-w-2xl text-sm text-indigo/65">Upload stickers once and place them anywhere: in posts with the Sticker button (or /sticker), and on pages in the Page editor. Replace file changes the picture everywhere it is used.</p>
      </div>
      <StickerUpload />
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" className="adm-field max-w-xs" placeholder="Search name, words, tags" aria-label="Search stickers" value={q} onChange={(e) => setQ(e.target.value)} />
        {(
          [
            ["new", "Newest"],
            ["used", "Used most"],
            ["views", "Seen most"],
            ["unused", "Never used"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" className="adm-chip" aria-pressed={sort === k} onClick={() => setSort(k)}>
            {l}
          </button>
        ))}
        {owner ? (
          <button type="button" className="adm-chip ml-auto" aria-pressed={bin !== null} onClick={() => (bin ? setBin(null) : loadBin())}>
            Bin
          </button>
        ) : null}
      </div>
      {bin ? (
        <div className="grid gap-2">
          <p className="text-sm font-bold">In the bin (deleted for good after 30 days)</p>
          {bin.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {bin.map((s) => (
                <li key={s.id} className="grid gap-2 rounded-[14px] border border-indigo/12 bg-white p-3">
                  <img src={s.src} alt="" className="aspect-square w-full object-contain opacity-60" />
                  <p className="truncate text-sm font-bold">{s.name}</p>
                  <button
                    type="button"
                    className="adm-btn adm-btn-quiet !min-h-9 text-sm"
                    onClick={async () => {
                      await send("/api/admin/stickers", "POST", { action: "restore", id: s.id }).catch(fail);
                      toast("Back in the library.");
                      void loadBin();
                      void reload();
                    }}
                  >
                    Bring back
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-indigo/65">The bin is empty.</p>
          )}
        </div>
      ) : null}
      {!lib ? (
        <p className="text-indigo/65">Loading…</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {list.map((s) => (
            <Card key={`${s.id}-${s.src}`} s={s} owner={owner} onChanged={reload} />
          ))}
        </ul>
      )}
      {owner && lib ? <Rules list={lib.rules} stickers={lib.list} onChanged={reload} /> : null}
    </div>
  );
}
