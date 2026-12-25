"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { formatDate } from "@/lib/text";
import { Icon } from "@/components/ui/Icon";
import { SOURCE_CODES, SOURCES, isSource } from "@/lib/sources";
import { fail, useAdminApi, type Item } from "./kit";

/** One source label: its colour, icon, and ₹ for purchases. */
export function SourceChip({ code }: { code: string }) {
  if (!isSource(code)) return <span className="text-xs">{code}</span>;
  const s = SOURCES[code];
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: s.bg, color: s.fg }} title={`${s.label} · ${s.where}`}>
      <Icon name={s.icon} size={13} />
      {s.paid ? <span aria-label="paid">₹</span> : null}
      {s.label}
    </span>
  );
}

type Event = { at: string; source: string; page: string | null; item: string | null; consent: boolean; wording: string | null; utm: Record<string, string> | null; note: string | null };

const when = (v: unknown) => (v ? `${formatDate(String(v))} ${new Date(String(v)).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}` : "");

/**
 * People and emails (round 2): one row per email with first source, latest source
 * and all labels. Filters by source, "agreed to emails" and date, all done on the
 * server so the CSV matches what is on screen. Open a row for every sign-up.
 */
export function PeopleTable() {
  const { call, raw } = useAdminApi();
  const [rows, setRows] = useState<Item[] | null>(null);
  const [source, setSource] = useState("");
  const [agreed, setAgreed] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (source) p.set("source", source);
    if (agreed) p.set("agreed", agreed);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    return p.toString();
  }, [source, agreed, from, to]);

  useEffect(() => {
    setRows(null);
    call(`/api/admin/data?what=people${params ? `&${params}` : ""}`)
      .then((d) => setRows(d.rows))
      .catch((e) => {
        setRows([]);
        fail(e);
      });
  }, [call, params]);

  const shown = useMemo(() => {
    const t = search.trim().toLowerCase();
    return (rows ?? []).filter((r) => !t || String(r.email).includes(t));
  }, [rows, search]);

  async function download(what: "people" | "people_events") {
    try {
      const r = await raw(`/api/admin/data?what=${what}&format=csv${params ? `&${params}` : ""}`);
      if (!r.ok) throw new Error("Couldn't export.");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${what === "people" ? "people" : "sign-ups"}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      fail(e);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-extrabold">People and emails</h2>
          <p className="mt-1 max-w-2xl text-sm text-indigo/65">
            Every email saved on the site, once per person, with each place it came from. &quot;Agreed to emails&quot; means on the newsletter list now. Send newsletters from Brevo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="adm-btn adm-btn-quiet" onClick={() => download("people")} disabled={!rows?.length}>
            CSV, one row per person
          </button>
          <button type="button" className="adm-btn adm-btn-quiet" onClick={() => download("people_events")} disabled={!rows?.length}>
            CSV, every sign-up
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-bold">
          Source
          <select className="adm-field" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="">All sources</option>
            {SOURCE_CODES.map((c) => (
              <option key={c} value={c}>
                {SOURCES[c].label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-bold">
          Agreed to emails
          <select className="adm-field" value={agreed} onChange={(e) => setAgreed(e.target.value)}>
            <option value="">Everyone</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs font-bold">
          From
          <input type="date" className="adm-field" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-bold">
          To
          <input type="date" className="adm-field" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <input type="search" className="adm-field max-w-xs" placeholder="Search emails" aria-label="Search emails" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {rows === null ? (
        <p className="text-indigo/65">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="rounded-[14px] border border-indigo/12 bg-white p-8 text-center text-indigo/65">Nobody matches these filters.</p>
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-indigo/12 bg-white">
          <table className="w-full min-w-[820px] border-collapse text-left text-[0.9rem]">
            <caption className="sr-only">People and emails</caption>
            <thead>
              <tr>
                {["Email", "First source", "Latest source", "All labels", "Agreed to emails", "First seen", ""].map((h, i) => (
                  <th key={i} scope="col" className="border-b border-indigo/12 px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, 500).map((r) => {
                const isOpen = open === r.email;
                const events = (r.events ?? []) as Event[];
                return (
                  <Fragment key={r.email}>
                    <tr className="border-b border-indigo/12 align-top last:border-0">
                      <td className="px-4 py-2.5 font-semibold">{r.email}</td>
                      <td className="px-4 py-2.5">
                        <SourceChip code={r.first_source} />
                      </td>
                      <td className="px-4 py-2.5">
                        <SourceChip code={r.latest_source} />
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="flex flex-wrap gap-1">
                          {(r.labels as string[]).map((l) => (
                            <SourceChip key={l} code={l} />
                          ))}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-indigo/65">{r.agreed_to_emails ? "Yes" : "No"}</td>
                      <td className="px-4 py-2.5 text-indigo/65">{r.first_seen ? formatDate(String(r.first_seen)) : ""}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" className="adm-btn adm-btn-quiet" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.email)}>
                          {isOpen ? "Hide" : `${events.length} sign-up${events.length === 1 ? "" : "s"}`}
                        </button>
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr className="border-b border-indigo/12 bg-[#f7f5f0]">
                        <td colSpan={7} className="px-4 py-3">
                          <ul className="grid gap-3">
                            {events.map((e, i) => (
                              <li key={i} className="grid gap-1 text-[0.85rem]">
                                <span className="flex flex-wrap items-center gap-2">
                                  <SourceChip code={e.source} />
                                  <span className="text-indigo/65">{when(e.at)}</span>
                                  {e.page ? <span className="text-indigo/65">on {e.page}</span> : null}
                                  {e.item ? <span className="text-indigo/65">· {e.item}</span> : null}
                                </span>
                                <span>
                                  {e.consent ? (
                                    <>
                                      Agreed to emails: <q>{e.wording || "wording not saved"}</q>
                                    </>
                                  ) : (
                                    "Did not agree to emails here."
                                  )}
                                </span>
                                {e.utm ? (
                                  <span className="text-indigo/65">
                                    Campaign:{" "}
                                    {Object.entries(e.utm)
                                      .map(([k, v]) => `${k.replace(/^utm_/, "")} ${v}`)
                                      .join(", ")}
                                  </span>
                                ) : null}
                                {e.note ? <span className="text-indigo/65">{e.note}</span> : null}
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {shown.length > 500 ? <p className="p-3 text-xs text-indigo/65">Showing the first 500. Download the CSV for all {shown.length}.</p> : null}
        </div>
      )}
    </div>
  );
}
