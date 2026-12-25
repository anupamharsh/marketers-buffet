"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
type Hit = { kind: string; label: string; title: string; sub: string; href: string; why: string };
import { track } from "@/lib/analytics";
import { Icon } from "@/components/ui/Icon";

export const OPEN_SEARCH = "mb:search";
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH));

/** The menu's search: everything, by words and meaning (server, /api/search). Ctrl/⌘ + K. */
export function SearchPanel() {
  const [found, setFound] = useState<{ results: Hit[]; close: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const last = useRef<HTMLElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onQuery = (e: Event) => setQ(String((e as CustomEvent).detail ?? ""));
    window.addEventListener("mb:search", onQuery);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener(OPEN_SEARCH, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_SEARCH, onOpen);
      window.removeEventListener("mb:search", onQuery);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (open) {
      last.current = document.activeElement as HTMLElement;
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => input.current?.focus());
    } else {
      document.body.style.overflow = "";
      last.current?.focus?.();
    }
  }, [open]);

  // Results after a 250ms pause; the search is saved once the box has been still for a second.
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) return setFound(null);
    const ctl = new AbortController();
    const run = (log: boolean) =>
      fetch(`/api/search?q=${encodeURIComponent(term)}${log ? "&log=1" : ""}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : { results: [], close: false }))
        .then((d) => setFound({ results: d.results ?? [], close: Boolean(d.close) }))
        .catch(() => {});
    const t1 = window.setTimeout(() => run(false), 250);
    const t2 = window.setTimeout(() => {
      run(true);
      track({ event: "site_search", search_term: term.toLowerCase().slice(0, 80) });
    }, 1200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ctl.abort();
    };
  }, [q, open]);
  const results = useMemo(() => found?.results ?? [], [found]);
  useEffect(() => setActive(0), [q]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[150] flex items-start justify-center bg-indigo/50 px-4 pt-[12vh]"
      onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setActive((a) => Math.min(a + 1, results.length - 1));
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setActive((a) => Math.max(a - 1, 0));
        }
        if (e.key === "Enter" && results[active]) {
          e.preventDefault();
          go(results[active].href);
        }
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Search" className="card w-full max-w-[640px] bg-white">
        <div className="flex items-center gap-3 px-5">
          <Icon name="search" size={20} />
          <label htmlFor="mb-search" className="sr-only">
            Search blogs, automations, AI edge and templates
          </label>
          <input
            ref={input}
            id="mb-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search blogs, automations, AI and templates…"
            className="h-16 flex-1 bg-transparent text-lg font-bold outline-none placeholder:font-medium placeholder:text-indigo/55"
            role="combobox"
            aria-expanded="true"
            aria-controls="mb-search-results"
            aria-activedescendant={results[active] ? `mb-r-${active}` : undefined}
            autoComplete="off"
          />
          <button onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-full bg-offwhite" aria-label="Close search">
            <Icon name="x" size={18} />
          </button>
        </div>
        <ul id="mb-search-results" role="listbox" className="max-h-[55vh] overflow-y-auto p-2">
          {q.trim().length < 2 ? (
            <li className="px-4 py-8 text-center text-[0.95rem]">Type what you're after, in your own words. For example: reel ideas, ads report automatic.</li>
          ) : found && results.length === 0 ? (
            <li className="grid justify-items-center gap-3 px-4 py-8 text-center">
              <span>Nothing about &quot;{q.trim()}&quot; yet.</span>
              <button type="button" className="btn btn-main btn-sm" onClick={() => go(`/blog?ask=${encodeURIComponent(q.trim())}#request`)}>
                Ask for it
              </button>
            </li>
          ) : (
            <>
            {found?.close ? <li className="px-4 pb-1 pt-3 text-[0.9rem] font-bold">Nothing exact. These are close.</li> : null}
            {results.map((r, i) => (
              <li key={r.href} id={`mb-r-${i}`} role="option" aria-selected={i === active}>
                <button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r.href)}
                  className={`flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left  ${i === active ? "bg-paleyellow" : ""}`}
                >
                  <span className="label w-[5.5rem] shrink-0">{r.label}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-extrabold">{r.title}</span>
                    <span className="block truncate text-sm font-medium">{r.sub}</span>
                    <span className="block truncate text-xs font-bold text-indigo/65">{r.why}</span>
                  </span>
                  <Icon name="arrow-right" size={16} className={i === active ? "" : "text-transparent"} />
                </button>
              </li>
            ))}
            </>
          )}
        </ul>
        <div className="flex justify-between border-t border-indigo/10 px-5 py-3 text-xs font-bold">
          <span>↑ ↓ to move · Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
