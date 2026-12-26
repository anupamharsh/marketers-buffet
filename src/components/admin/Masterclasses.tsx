"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui/Toaster";
import { formatDate } from "@/lib/text";
import { Field, Panel, Select, TextArea, TextInput, Toggle, fail, slugify, useAdminApi, type Item } from "./kit";
import { PictureField } from "./pictures/PictureField";
import { FileRow } from "./TemplateFiles";
import { whenIST } from "@/content/events";

/*
 * Masterclasses (round 1 functional spec, admin "Masterclasses" and "Guests"): create a
 * session, sell seats, see attendees with check-in and CSV, feedback, and the guest's share.
 */

const lines = (v: unknown) => (Array.isArray(v) ? v.join("\n") : "");
const split = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
/** <input type="datetime-local"> works in local time; the server stores UTC. */
const toLocal = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : "");

const blank = (): Item => ({
  title: "",
  line: "",
  topic: "",
  guest: { name: "", role: "", bio: "", links: [], brands: [] },
  startsAt: "",
  minutes: 75,
  price: 299,
  earlyPrice: "",
  earlyUntil: "",
  seats: "",
  language: "English",
  learn: [],
  forWho: [],
  notFor: [],
  agenda: [],
  gets: ["Live session and Q&A", "The recording", "The slides", "A certificate of attendance"],
  faq: [],
  refund: "Move your seat to another session up to 24 hours before. No refunds after the session starts.",
  recordingDays: 30,
  recordingPrice: "",
  share: 60,
  payout: "pending",
});

export function Masterclasses() {
  const { call, send, raw } = useAdminApi();
  const [list, setList] = useState<{ rows: Item[]; waitlist: number; interest: Item[] } | null>(null);
  const [edit, setEdit] = useState<{ slug: string; original: string | null; status: string; data: Item; attendees: Item[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => call("/api/admin/masterclasses").then(setList).catch(fail), [call]);
  useEffect(() => {
    void load();
  }, [load]);

  async function open(slug: string | null) {
    if (!slug) return setEdit({ slug: "", original: null, status: "draft", data: blank(), attendees: [] });
    try {
      const d = await call(`/api/admin/masterclasses?slug=${encodeURIComponent(slug)}`);
      setEdit({ slug, original: slug, status: d.status, data: { ...blank(), ...d.item }, attendees: d.attendees });
    } catch (e) {
      fail(e);
    }
  }
  async function save(status?: string) {
    if (!edit) return;
    setBusy(true);
    try {
      const slug = edit.slug || slugify(edit.data.title);
      const d = await send<{ slug: string }>("/api/admin/masterclasses", "POST", { action: "save", slug, originalSlug: edit.original, status: status ?? edit.status, data: edit.data });
      setEdit({ ...edit, slug: d.slug, original: d.slug, status: status ?? edit.status });
      toast(status === "published" ? "Published. The waitlist gets an email within the hour." : "Saved.");
      void load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  async function csv(slug: string) {
    const r = await raw(`/api/admin/masterclasses?slug=${encodeURIComponent(slug)}&csv=1`);
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendees-${slug}.csv`;
    a.click();
  }

  if (edit) {
    const d = edit.data;
    const set = (p: Item) => setEdit({ ...edit, data: { ...d, ...p } });
    const g = d.guest ?? {};
    const setG = (p: Item) => set({ guest: { ...g, ...p } });
    return (
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="adm-btn adm-btn-quiet" onClick={() => (setEdit(null), void load())}>
            ← All masterclasses
          </button>
          <span className="adm-pill">{edit.status === "published" ? "Live" : "Draft"}</span>
          <span className="ml-auto flex gap-2">
            <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => save()}>
              Save
            </button>
            {edit.status === "published" ? (
              <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => save("draft")}>
                Unpublish
              </button>
            ) : (
              <button type="button" className="adm-btn" disabled={busy} onClick={() => save("published")}>
                Publish
              </button>
            )}
            {edit.original ? (
              <a href={`/masterclasses/${edit.original}`} target="_blank" rel="noopener" className="adm-btn adm-btn-quiet">
                View
              </a>
            ) : null}
          </span>
        </div>
        <Panel title="The session">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Title" className="md:col-span-2">
              <TextInput value={d.title} max={140} onChange={(title) => set({ title })} />
            </Field>
            <Field label="One line under the title" className="md:col-span-2">
              <TextInput value={d.line} max={200} onChange={(line) => set({ line })} />
            </Field>
            <Field label="Address" hint="marketersbuffet.com/masterclasses/…">
              <TextInput value={edit.slug} max={90} placeholder={slugify(d.title || "")} onChange={(s) => setEdit({ ...edit, slug: slugify(s) })} />
            </Field>
            <Field label="Topic" hint="For filters and “Want a full course on this?”">
              <TextInput value={d.topic} max={60} onChange={(topic) => set({ topic })} />
            </Field>
            <Field label="Date and time (your time zone)" hint={d.startsAt ? whenIST(d.startsAt) : "Shown to visitors in IST"}>
              <input type="datetime-local" className="adm-field" value={toLocal(d.startsAt)} onChange={(e) => set({ startsAt: fromLocal(e.target.value) })} />
            </Field>
            <Field label="Length in minutes">
              <TextInput type="number" value={String(d.minutes ?? "")} onChange={(v) => set({ minutes: Number(v) })} />
            </Field>
            <Field label="Language">
              <TextInput value={d.language} max={40} onChange={(language) => set({ language })} />
            </Field>
            <Field label="Seats" hint="Empty for no limit. “Few seats left” shows at 10 or fewer.">
              <TextInput type="number" value={String(d.seats ?? "")} onChange={(seats) => set({ seats })} />
            </Field>
          </div>
          <div className="mt-4">
            <PictureField slot="mcCover" value={d.cover} title={d.title} onChange={(cover) => set({ cover })} hint="Without one, the card shows Miss Deck on yellow." />
          </div>
        </Panel>
        <Panel title="Price">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Price (₹)">
              <TextInput type="number" value={String(d.price ?? "")} onChange={(price) => set({ price })} />
            </Field>
            <Field label="Early-bird price (₹)" hint="Optional">
              <TextInput type="number" value={String(d.earlyPrice ?? "")} onChange={(earlyPrice) => set({ earlyPrice })} />
            </Field>
            <Field label="Early bird ends">
              <input type="datetime-local" className="adm-field" value={toLocal(d.earlyUntil)} onChange={(e) => set({ earlyUntil: fromLocal(e.target.value) })} />
            </Field>
            <Field label="Members book first, everyone from" hint="Optional: early access for signed-in members">
              <input type="datetime-local" className="adm-field" value={toLocal(d.publicFrom)} onChange={(e) => set({ publicFrom: fromLocal(e.target.value) })} />
            </Field>
            <Field label="Refund or transfer rule" className="md:col-span-2" hint="Shown beside the button">
              <TextInput value={d.refund} max={400} onChange={(refund) => set({ refund })} />
            </Field>
          </div>
        </Panel>
        <Panel title="The guest">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name">
              <TextInput value={g.name ?? ""} max={80} onChange={(name) => setG({ name })} />
            </Field>
            <Field label="Role" hint="Such as “Growth Lead at a D2C brand”">
              <TextInput value={g.role ?? ""} max={120} onChange={(role) => setG({ role })} />
            </Field>
            <Field label="Bio" className="md:col-span-2">
              <TextArea value={g.bio ?? ""} max={1500} onChange={(bio) => setG({ bio })} />
            </Field>
            <Field label="Brands worked with" hint="One per line">
              <TextArea rows={3} value={lines(g.brands)} onChange={(v) => setG({ brands: split(v) })} />
            </Field>
            <Field label="Links" hint="One per line: Label | https://…">
              <TextArea rows={3} value={(g.links ?? []).map((l: Item) => `${l.label} | ${l.url}`).join("\n")} onChange={(v) => setG({ links: split(v).map((x) => { const [label, url] = x.includes("|") ? x.split("|").map((s) => s.trim()) : ["Link", x]; return { label, url }; }) })} />
            </Field>
          </div>
          <div className="mt-4">
            <PictureField slot="guest" value={g.photo} title={g.name} onChange={(photo) => setG({ photo })} />
          </div>
        </Panel>
        <Panel title="The page">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="What you'll learn" hint="3 to 5, one per line">
              <TextArea rows={5} value={lines(d.learn)} onChange={(v) => set({ learn: split(v) })} />
            </Field>
            <Field label="What you get" hint="One per line">
              <TextArea rows={5} value={lines(d.gets)} onChange={(v) => set({ gets: split(v) })} />
            </Field>
            <Field label="Who it's for" hint="One per line">
              <TextArea rows={3} value={lines(d.forWho)} onChange={(v) => set({ forWho: split(v) })} />
            </Field>
            <Field label="Who should skip it" hint="One per line">
              <TextArea rows={3} value={lines(d.notFor)} onChange={(v) => set({ notFor: split(v) })} />
            </Field>
            <Field label="Agenda" hint="One per line: 0:00 | What happens">
              <TextArea rows={5} value={(d.agenda ?? []).map((a: Item) => `${a.time} | ${a.text}`).join("\n")} onChange={(v) => set({ agenda: split(v).map((x) => { const [time, ...t] = x.split("|"); return t.length ? { time: time.trim(), text: t.join("|").trim() } : { time: "", text: x }; }) })} />
            </Field>
            <Field label="Questions" hint="Question on one line, answer on the next, empty line between">
              <TextArea rows={5} value={(d.faq ?? []).map((f: Item) => `${f.q}\n${f.a}`).join("\n\n")} onChange={(v) => set({ faq: v.split(/\n\s*\n/).map((b) => { const [q, ...a] = b.split("\n"); return { q: q.trim(), a: a.join(" ").trim() }; }).filter((f) => f.q && f.a) })} />
            </Field>
          </div>
        </Panel>
        <Panel title="Private: only ticket holders see these">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Meeting link" hint="Google Meet, Zoom or StreamYard. Shown in the account 15 minutes before, and in the 1-hour email.">
              <TextInput value={d.meeting ?? ""} max={500} placeholder="https://meet.google.com/…" onChange={(meeting) => set({ meeting })} />
            </Field>
            <Field label="Recording link" hint="An unlisted YouTube or Drive link, after the session">
              <TextInput value={d.recording ?? ""} max={500} placeholder="https://…" onChange={(recording) => set({ recording })} />
            </Field>
            <Field label="Recording open for (days)" hint="0 = lifetime">
              <TextInput type="number" value={String(d.recordingDays ?? 30)} onChange={(v) => set({ recordingDays: Number(v) })} />
            </Field>
            <Field label="Sell the recording after (₹)" hint="Empty: not for sale">
              <TextInput type="number" value={String(d.recordingPrice ?? "")} onChange={(recordingPrice) => set({ recordingPrice })} />
            </Field>
          </div>
          <div className="mt-4">
            {edit.slug || d.title ? (
              <FileRow slug={`mc-${edit.slug || slugify(d.title)}`} file={{ label: "Slides", key: d.slidesKey ?? "" }} onChange={(f) => set({ slidesKey: f.key })} onRemove={() => set({ slidesKey: undefined })} />
            ) : (
              <p className="text-sm text-indigo/65">Add a title to upload the slides.</p>
            )}
          </div>
          <div className="mt-4">
            <Toggle checked={Boolean(d.cancelled)} onChange={(cancelled) => set({ cancelled: cancelled || undefined })} label="Cancelled" hint="Stops sales and tells visitors. Refund ticket holders in Razorpay." />
          </div>
        </Panel>
        <Panel title="Guest's share and payout">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Guest share (%)">
              <TextInput type="number" value={String(d.share ?? 60)} onChange={(v) => set({ share: Number(v) })} />
            </Field>
            <Field label="Payout">
              <Select value={d.payout ?? "pending"} onChange={(payout) => set({ payout })} options={[{ value: "pending", label: "Pending" }, { value: "paid", label: "Paid" }]} />
            </Field>
            <div className="text-sm">
              {(() => {
                const gross = edit.attendees.reduce((n, a) => n + Number(a.paid || 0), 0);
                const fees = Math.round(gross * 0.02 * 100) / 100;
                return (
                  <p>
                    Tickets: {edit.attendees.length} · Gross ₹{gross.toLocaleString("en-IN")}
                    <br />
                    Gateway fees about ₹{fees.toLocaleString("en-IN")} (2%) · Guest gets about ₹{Math.round(((gross - fees) * Number(d.share ?? 60)) / 100).toLocaleString("en-IN")}
                  </p>
                );
              })()}
            </div>
          </div>
        </Panel>
        {edit.original ? (
          <Panel
            title={`Attendees (${edit.attendees.length})`}
            actions={
              edit.attendees.length ? (
                <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => csv(edit.original!)}>
                  Download CSV
                </button>
              ) : null
            }
          >
            {edit.attendees.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-indigo/10">
                      <th className="py-2 pr-3">Email</th>
                      <th className="py-2 pr-3">Paid</th>
                      <th className="py-2 pr-3">Checked in</th>
                      <th className="py-2 pr-3">Rating</th>
                      <th className="py-2 pr-3">Next topic</th>
                      <th className="py-2">Full course?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {edit.attendees.map((a) => (
                      <tr key={a.email} className="border-b border-indigo/5">
                        <td className="py-2 pr-3">{a.email}</td>
                        <td className="py-2 pr-3">
                          ₹{a.paid} · {a.paid_at ? formatDate(a.paid_at) : ""}
                        </td>
                        <td className="py-2 pr-3">
                          <input
                            type="checkbox"
                            aria-label={`Checked in: ${a.email}`}
                            checked={Boolean(a.checked_in)}
                            onChange={async (e) => {
                              const on = e.target.checked;
                              setEdit({ ...edit, attendees: edit.attendees.map((x) => (x.email === a.email ? { ...x, checked_in: on } : x)) });
                              await send("/api/admin/masterclasses", "POST", { action: "checkin", slug: edit.original, email: a.email, on }).catch(fail);
                            }}
                          />
                        </td>
                        <td className="py-2 pr-3">{a.rating ?? ""}</td>
                        <td className="py-2 pr-3">{a.next_topic ?? ""}</td>
                        <td className="py-2">{a.course ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-indigo/65">No tickets sold yet.</p>
            )}
          </Panel>
        ) : null}
        {edit.original && !edit.attendees.length ? (
          <button
            type="button"
            className="adm-btn adm-btn-quiet justify-self-start"
            onClick={async () => {
              if (!window.confirm("Delete this session? This can't be undone.")) return;
              try {
                await send("/api/admin/masterclasses", "POST", { action: "delete", slug: edit.original });
                setEdit(null);
                void load();
              } catch (e) {
                fail(e);
              }
            }}
          >
            Delete session
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-extrabold">Masterclasses</h2>
          <p className="text-sm text-indigo/65">{list ? `${list.waitlist} people on the waitlist. Publishing a session emails them once.` : "Loading…"}</p>
        </div>
        <button type="button" className="adm-btn" onClick={() => open(null)}>
          + New masterclass
        </button>
      </div>
      {list?.rows.length ? (
        <ul className="grid gap-2">
          {list.rows.map((m) => (
            <li key={m.slug} className="flex flex-wrap items-center gap-3 rounded-[14px] border border-indigo/12 bg-white p-4">
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{m.data.title}</span>
                <span className="block text-sm text-indigo/65">
                  {m.data.startsAt ? whenIST(m.data.startsAt) : ""} · {m.seats}
                  {m.data.seats ? ` of ${m.data.seats}` : ""} seats · ₹{(m.revenue / 100).toLocaleString("en-IN")}
                  {m.data.cancelled ? " · Cancelled" : ""}
                </span>
              </span>
              <span className="adm-pill">{m.status === "published" ? "Live" : "Draft"}</span>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => open(m.slug)}>
                Edit
              </button>
            </li>
          ))}
        </ul>
      ) : list ? (
        <p className="rounded-[14px] bg-white p-5 text-sm">No sessions yet. The public page shows the waitlist and the sample card until the first one is published.</p>
      ) : null}
      {list?.interest.length ? (
        <Panel title="“Want a full course on this?” answers">
          <ul className="grid gap-1 text-sm">
            {list.interest.map((i) => (
              <li key={i.topic}>
                <strong>{i.topic}</strong>: {i.n} {i.n === 1 ? "answer" : "answers"}
                {i.prices ? ` · would pay: ${i.prices}` : ""}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}

/** E-books (functional spec, admin "E-books"). */
export function Ebooks() {
  const { call, send } = useAdminApi();
  const [rows, setRows] = useState<Item[] | null>(null);
  const [edit, setEdit] = useState<{ slug: string; original: string | null; status: string; data: Item } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => call("/api/admin/ebooks").then((d) => setRows(d.rows)).catch(fail), [call]);
  useEffect(() => {
    void load();
  }, [load]);
  async function save(status?: string) {
    if (!edit) return;
    setBusy(true);
    try {
      const slug = edit.slug || slugify(edit.data.title);
      const d = await send<{ slug: string }>("/api/admin/ebooks", "POST", { action: "save", slug, originalSlug: edit.original, status: status ?? edit.status, data: edit.data });
      setEdit({ ...edit, slug: d.slug, original: d.slug, status: status ?? edit.status });
      toast("Saved.");
      void load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  if (edit) {
    const d = edit.data;
    const set = (p: Item) => setEdit({ ...edit, data: { ...d, ...p } });
    const slug = edit.slug || slugify(d.title || "");
    return (
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setEdit(null)}>
            ← All e-books
          </button>
          <span className="adm-pill">{edit.status === "published" ? "Live" : "Draft"}</span>
          <span className="ml-auto flex gap-2">
            <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => save()}>
              Save
            </button>
            <button type="button" className="adm-btn" disabled={busy} onClick={() => save(edit.status === "published" ? "draft" : "published")}>
              {edit.status === "published" ? "Unpublish" : "Publish"}
            </button>
          </span>
        </div>
        <Panel title="The e-book">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Title" className="md:col-span-2">
              <TextInput value={d.title ?? ""} max={140} onChange={(title) => set({ title })} />
            </Field>
            <Field label="One-line promise" className="md:col-span-2">
              <TextInput value={d.promise ?? ""} max={200} onChange={(promise) => set({ promise })} />
            </Field>
            <Field label="Address" hint="marketersbuffet.com/masterclasses/ebooks/…">
              <TextInput value={edit.slug} max={90} placeholder={slugify(d.title || "")} onChange={(s) => setEdit({ ...edit, slug: slugify(s) })} />
            </Field>
            <Field label="Topic" hint="For the filters">
              <TextInput value={d.topic ?? ""} max={60} onChange={(topic) => set({ topic })} />
            </Field>
            <Field label="Author">
              <TextInput value={d.author ?? "Anupam Harsh"} max={80} onChange={(author) => set({ author })} />
            </Field>
            <Field label="Pages">
              <TextInput type="number" value={String(d.pages ?? "")} onChange={(v) => set({ pages: Number(v) })} />
            </Field>
            <Field label="Price (₹)" hint="Empty for free">
              <TextInput type="number" value={d.price === null || d.price === undefined ? "" : String(d.price)} onChange={(v) => set({ price: v === "" ? null : Number(v) })} />
            </Field>
            <Field label="Formats">
              <Select value={(d.formats ?? ["PDF"]).join("+")} onChange={(v) => set({ formats: v.split("+") })} options={[{ value: "PDF", label: "PDF" }, { value: "EPUB", label: "EPUB" }, { value: "PDF+EPUB", label: "PDF and EPUB" }]} />
            </Field>
            <Field label="Chapters" hint="One per line">
              <TextArea rows={6} value={lines(d.chapters)} onChange={(v) => set({ chapters: split(v) })} />
            </Field>
            <Field label="Who it's for" hint="One per line">
              <TextArea rows={6} value={lines(d.whoFor)} onChange={(v) => set({ whoFor: split(v) })} />
            </Field>
            <Field label="About the author" className="md:col-span-2">
              <TextArea value={d.authorBio ?? ""} max={800} onChange={(authorBio) => set({ authorBio })} />
            </Field>
            <Field label="Related masterclass (address)" hint="Optional, such as writing-hooks">
              <TextInput value={d.related ?? ""} max={90} onChange={(related) => set({ related: slugify(related) })} />
            </Field>
          </div>
          <div className="mt-4 grid gap-4">
            <PictureField slot="ebookCover" value={d.cover} title={d.title} onChange={(cover) => set({ cover })} />
            {[0, 1, 2].map((i) => (
              <PictureField key={i} slot="ebookSample" value={d.samples?.[i]} title={d.title} onChange={(p) => set({ samples: [0, 1, 2].map((k) => (k === i ? p : d.samples?.[k])).filter(Boolean) })} />
            ))}
          </div>
        </Panel>
        <Panel title="The file">
          {slug ? <FileRow slug={`ebook-${slug}`} file={{ label: "E-book", key: d.fileKey ?? "" }} onChange={(f) => set({ fileKey: f.key })} onRemove={() => set({ fileKey: undefined })} /> : <p className="text-sm">Add a title first.</p>}
          <div className="mt-4">
            <Toggle checked={d.watermark !== false} onChange={(watermark) => set({ watermark })} label="Stamp the buyer's email on every PDF page" hint="Discourages sharing. EPUB files go out as they are." />
          </div>
        </Panel>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[1.125rem] font-extrabold">E-books</h2>
        <button type="button" className="adm-btn" onClick={() => setEdit({ slug: "", original: null, status: "draft", data: { formats: ["PDF"], watermark: true, author: "Anupam Harsh", price: null } })}>
          + New e-book
        </button>
      </div>
      {rows?.length ? (
        <ul className="grid gap-2">
          {rows.map((e) => (
            <li key={e.slug} className="flex flex-wrap items-center gap-3 rounded-[14px] border border-indigo/12 bg-white p-4">
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{e.data.title}</span>
                <span className="block text-sm text-indigo/65">
                  {e.data.price === null ? "Free" : `₹${e.data.price}`} · {e.sales} sold · {e.free} free downloads{e.data.fileKey ? "" : " · No file yet"}
                </span>
              </span>
              <span className="adm-pill">{e.status === "published" ? "Live" : "Draft"}</span>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => setEdit({ slug: e.slug, original: e.slug, status: e.status, data: e.data })}>
                Edit
              </button>
            </li>
          ))}
        </ul>
      ) : rows ? (
        <p className="rounded-[14px] bg-white p-5 text-sm">No e-books yet. The public page shows a newsletter sign-up until the first one is published.</p>
      ) : (
        <p>Loading…</p>
      )}
    </div>
  );
}
