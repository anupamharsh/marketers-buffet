"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { Kind } from "@/content/types";
import { Icon } from "@/components/ui/Icon";
import { track } from "@/lib/analytics";
import { ASK_EVENT } from "@/components/article/PageEnd";

export type GridItem = { id: string; facets: string[]; text: string; node: ReactNode; sort?: Record<string, number> };
/** More filter groups (each with its own address parameter) and sort options. */
export type FilterGroup = { param: string; label: string; options: { value: string; label: ReactNode }[] };
export type SortOption = { value: string; label: string; key: string; dir: "asc" | "desc" };
type Hit = { kind: Kind; slug: string; label: string; title: string; sub: string; href: string; why: string };

/**
 * A section page's list (round 2): a large search box, the filter chips, the cards.
 * Search runs on the server (words and meaning) for this section, or everywhere with the
 * switch. Filters work together with search, and the search, the switch and the filter
 * all stay in the page address (?q=, ?all=1, ?{param}=) so a search can be shared.
 * The full list is in the HTML for search engines.
 */
export function FilterGrid({
  kind,
  items,
  filters,
  param,
  label,
  searchLabel = "Search",
  featured,
  featuredId,
  empty = "Nothing here yet. Try another filter.",
  groups = [],
  sorts = [],
}: {
  kind: Kind;
  items: GridItem[];
  filters: { value: string; label: ReactNode }[];
  param: string;
  label: string;
  searchLabel?: string;
  /** Shown above the grid only when no filter or search is active. */
  featured?: ReactNode;
  /** Grid item hidden while the featured card is showing (so it isn't listed twice). */
  featuredId?: string;
  empty?: string;
  groups?: FilterGroup[];
  sorts?: SortOption[];
}) {
  const id = useId();
  const [active, setActive] = useState("all");
  const [more, setMore] = useState<Record<string, string>>({});
  const [sortBy, setSortBy] = useState("");
  const [query, setQuery] = useState("");
  const [everywhere, setEverywhere] = useState(false);
  const [found, setFound] = useState<{ q: string; all: boolean; results: Hit[]; close: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const ready = useRef(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const v = p.get(param);
    if (v && filters.some((f) => f.value === v)) setActive(v);
    setQuery(p.get("q") ?? "");
    setEverywhere(p.get("all") === "1");
    setMore(Object.fromEntries(groups.map((g) => [g.param, g.options.some((o) => o.value === p.get(g.param)) ? p.get(g.param)! : "all"])));
    const sv = p.get("sort");
    if (sv && sorts.some((x) => x.value === sv)) setSortBy(sv);
    ready.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param, filters]);

  // Keep everything in the address.
  useEffect(() => {
    if (!ready.current) return;
    const u = new URL(window.location.href);
    const set = (k: string, v: string | null) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    set(param, active === "all" ? null : active);
    set("q", query.trim() || null);
    set("all", everywhere && query.trim() ? "1" : null);
    for (const g of groups) set(g.param, more[g.param] && more[g.param] !== "all" ? more[g.param] : null);
    set("sort", sortBy || null);
    window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, query, everywhere, param, more, sortBy]);

  // Search after a 250ms pause; the search is saved once the box has been still for a second.
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setFound(null);
      return;
    }
    const ctl = new AbortController();
    const run = (log: boolean) =>
      fetch(`/api/search?q=${encodeURIComponent(term)}${everywhere ? "" : `&kind=${kind}`}${log ? "&log=1" : ""}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : { results: [], close: false }))
        .then((d) => setFound({ q: term, all: everywhere, results: d.results ?? [], close: Boolean(d.close) }))
        .catch(() => {})
        .finally(() => setLoading(false));
    setLoading(true);
    const t1 = setTimeout(() => run(false), 250);
    const t2 = setTimeout(() => {
      run(true);
      track({ event: "site_search", search_term: term.toLowerCase().slice(0, 80) });
    }, 1200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      ctl.abort();
    };
  }, [query, everywhere, kind]);

  // Hide filters that match nothing (handoff: hide the empty Poster and Toolkit filters)
  const usable = useMemo(() => filters.filter((f) => items.some((i) => i.facets.includes(f.value))), [filters, items]);
  const term = query.trim();
  const searching = term.length >= 2;
  const extraOn = Object.values(more).some((v) => v && v !== "all");
  const clean = active === "all" && !searching && !extraOn;
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  // In this section: the matching cards, in the search's order, with the filter applied.
  const shown = useMemo(() => {
    const pass = (i: GridItem) => (active === "all" || i.facets.includes(active)) && groups.every((g) => !more[g.param] || more[g.param] === "all" || i.facets.includes(more[g.param]));
    if (!searching) {
      const list = items.filter((i) => pass(i) && !(clean && featured && i.id === featuredId));
      const sort = sorts.find((x) => x.value === sortBy);
      return sort ? [...list].sort((a, b) => ((a.sort?.[sort.key] ?? 0) - (b.sort?.[sort.key] ?? 0)) * (sort.dir === "asc" ? 1 : -1)) : list;
    }
    if (!found || found.all) return [];
    return found.results.map((r) => byId.get(r.slug)).filter((i): i is GridItem => Boolean(i) && pass(i!));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, active, searching, found, byId, clean, featured, featuredId, more, sortBy]);
  const whyOf = useMemo(() => new Map((found?.results ?? []).map((r) => [r.slug, r.why])), [found]);

  const nothing = searching && found && !loading && found.results.length === 0;
  const askForIt = () => {
    window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: term }));
    document.getElementById("request")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="relative">
          <label htmlFor={`${id}-q`} className="sr-only">
            {searchLabel}
          </label>
          <span className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2">
            <Icon name="search" size={22} />
          </span>
          <input id={`${id}-q`} type="search" className="field !h-16 !pl-16 !text-[1.15rem] font-semibold" placeholder={searchLabel} value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div role="group" aria-label={label} className="no-scrollbar -mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 py-1">
            {[{ value: "all", label: "All" }, ...usable].map((f) => (
              <button key={f.value} type="button" className="pill shrink-0" aria-pressed={active === f.value} onClick={() => setActive(f.value)}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {groups.map((g) => (
            <label key={g.param} className="flex items-center gap-2 text-[0.95rem] font-bold">
              {g.label}
              <select className="field !h-11 !w-auto !py-0 !pr-9 text-[0.95rem]" value={more[g.param] ?? "all"} onChange={(e) => setMore((m) => ({ ...m, [g.param]: e.target.value }))}>
                <option value="all">All</option>
                {g.options
                  .filter((o) => items.some((i) => i.facets.includes(o.value)))
                  .map((o) => (
                    <option key={o.value} value={o.value}>
                      {typeof o.label === "string" ? o.label : o.value}
                    </option>
                  ))}
              </select>
            </label>
          ))}
          {sorts.length ? (
            <label className="flex items-center gap-2 text-[0.95rem] font-bold">
              Sort
              <select className="field !h-11 !w-auto !py-0 !pr-9 text-[0.95rem]" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="">Our pick</option>
                {sorts.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-3 text-[0.95rem] font-bold">
            <input type="checkbox" role="switch" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} className="h-5 w-5 accent-[#1a0b4b]" />
            Search everywhere
          </label>
          </div>
        </div>
      </div>

      {clean && featured ? <div className="mt-10">{featured}</div> : null}
      <p className="sr-only" aria-live="polite">
        {searching ? (loading ? "Searching" : `${found?.results.length ?? 0} results`) : `${shown.length} ${shown.length === 1 ? "result" : "results"}`}
      </p>

      {searching && found?.close ? <p className="mt-8 font-bold">Nothing exact. These are close.</p> : null}

      {nothing ? (
        <div className="card mt-10 grid justify-items-start gap-4 p-8">
          <p className="h4">Nothing about &quot;{term}&quot; yet.</p>
          <p>Ask for it, and it might be the next one.</p>
          <button type="button" className="btn btn-main" onClick={askForIt}>
            Ask for it
          </button>
        </div>
      ) : searching && found?.all ? (
        <ul className="mt-8 grid gap-3">
          {found.results.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="card flex items-center gap-4 !bg-white p-4 sm:p-5">
                <span className="label w-[7.5rem] shrink-0">{r.label}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold leading-snug">{r.title}</span>
                  <span className="block truncate text-[0.95rem]">{r.sub}</span>
                  <span className="mt-1 block text-[0.85rem] font-bold text-indigo/70">{r.why}</span>
                </span>
                <Icon name="arrow-right" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      ) : searching && !found ? (
        <p className="mt-10">Searching…</p>
      ) : shown.length ? (
        <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((i) => (
            <li key={i.id} className="grid content-start gap-2">
              {searching && whyOf.get(i.id) ? <span className="text-[0.85rem] font-bold text-indigo/70">{whyOf.get(i.id)}</span> : null}
              {i.node}
            </li>
          ))}
        </ul>
      ) : searching ? (
        <div className="card mt-10 grid justify-items-start gap-3 p-8">
          <p>Nothing with this filter. Try &quot;All&quot;, or switch on Search everywhere.</p>
        </div>
      ) : (
        <p className="card mt-10 p-8 text-center">{empty}</p>
      )}
    </>
  );
}
