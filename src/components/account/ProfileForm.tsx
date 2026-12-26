"use client";
/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { supabase } from "@/lib/supabase-browser";
import { AVATARS, AVATAR_BGS, type AvatarBg } from "@/lib/avatars";
import { WORDING } from "@/lib/sources";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";
import { PROFILE_CHANGED } from "@/components/layout/AccountButton";
import { MIN_PASSWORD } from "./SignIn";
import { Card } from "./Card";
import type { Me } from "./Account";

const changed = () => window.dispatchEvent(new Event(PROFILE_CHANGED));
const BOX = 256;

/** Own picture: pick a JPG, PNG or WebP (5 MB), move and zoom it inside the circle, saved at 512 × 512. */
function PhotoCrop({ file, onDone, onCancel }: { file: File; onDone: (b: Blob) => void; onCancel: () => void }) {
  const [src] = useState(() => URL.createObjectURL(file));
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = src;
    return () => URL.revokeObjectURL(src);
  }, [src]);
  if (!img) return <p>Loading the picture…</p>;
  const s0 = Math.max(BOX / img.naturalWidth, BOX / img.naturalHeight);
  const dw = img.naturalWidth * s0 * zoom;
  const dh = img.naturalHeight * s0 * zoom;
  const clamp = (o: { x: number; y: number }) => ({ x: Math.max(-(dw - BOX) / 2, Math.min((dw - BOX) / 2, o.x)), y: Math.max(-(dh - BOX) / 2, Math.min((dh - BOX) / 2, o.y)) });
  const o = clamp(off);
  const left = (BOX - dw) / 2 + o.x;
  const top = (BOX - dh) / 2 + o.y;
  const save = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, left * 2, top * 2, dw * 2, dh * 2);
    c.toBlob((b) => (b ? onDone(b) : toast("Couldn't use that picture.")), "image/webp", 0.9);
  };
  return (
    <div className="grid justify-items-start gap-3">
      <div
        className="relative touch-none select-none overflow-hidden rounded-full bg-offwhite ring-[3px] ring-mint"
        style={{ width: BOX, height: BOX, cursor: "grab" }}
        onPointerDown={(e: RPointerEvent) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, ox: o.x, oy: o.y };
        }}
        onPointerMove={(e) => drag.current && setOff(clamp({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }))}
        onPointerUp={() => (drag.current = null)}
        role="img"
        aria-label="Your picture inside the circle. Drag to move it."
      >
        <img src={src} alt="" draggable={false} className="absolute max-w-none" style={{ left, top, width: dw, height: dh }} />
      </div>
      <label className="flex w-[256px] items-center gap-3 text-sm font-bold">
        Zoom
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[#1a0b4b]" />
      </label>
      <div className="flex gap-2">
        <button type="button" className="btn btn-main btn-sm" onClick={save}>
          Use this picture
        </button>
        <button type="button" className="btn btn-second btn-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export function ProfileForm({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const { api } = useAuth();
  const [f, setF] = useState({ ...me.profile, links: { ...me.profile.links } });
  const [busy, setBusy] = useState(false);
  const [crop, setCrop] = useState<File | null>(null);
  const put = (body: Record<string, unknown>) => api("/api/me", { method: "PUT", body: JSON.stringify(body) });

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await put({ name: f.name, displayName: f.displayName, position: f.position, company: f.company, city: f.city, links: f.links, avatar: f.avatar, avatarBg: f.avatarBg });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return toast(d.message || "Couldn't save. Try again.");
    toast("Profile saved.");
    changed();
    onSaved();
  }

  async function upload(b: Blob) {
    setCrop(null);
    setBusy(true);
    try {
      const s = await (await api("/api/me/photo", { method: "POST", body: JSON.stringify({ step: "start", size: b.size }) })).json();
      if (!s.uploadUrl) throw new Error(s.message);
      const up = await fetch(s.uploadUrl, { method: "PUT", headers: { "content-type": "image/webp" }, body: b });
      if (!up.ok) throw new Error();
      const d = await (await api("/api/me/photo", { method: "POST", body: JSON.stringify({ step: "done", key: s.key }) })).json();
      if (!d.photo) throw new Error(d.message);
      setF((x) => ({ ...x, photo: d.photo }));
      toast("Picture saved.");
      changed();
      onSaved();
    } catch (x) {
      toast((x as Error).message || "The upload didn't finish. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    await api("/api/me/photo", { method: "DELETE" });
    setF((x) => ({ ...x, photo: null }));
    changed();
    onSaved();
  }

  const input = (k: "name" | "displayName" | "position" | "company" | "city", label: string, hint?: string, auto?: string) => (
    <label className="grid gap-1.5 text-sm font-semibold">
      {label}
      <input className="field" value={f[k]} maxLength={k === "displayName" ? 40 : 60} onChange={(e) => setF({ ...f, [k]: e.target.value })} autoComplete={auto} />
      {hint ? <span className="text-xs font-normal">{hint}</span> : null}
    </label>
  );

  return (
    <form onSubmit={save} className="grid gap-5">
      <Card title="Picture">
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar id={me.user.id} face={{ photo: f.photo, avatar: f.avatar, bg: f.avatarBg }} size={96} ring />
            <div className="grid gap-2">
              <label className={`btn btn-second btn-sm cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
                {f.photo ? "Upload a new picture" : "Upload your own"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return toast("Use a JPG, PNG or WebP picture.");
                    if (file.size > 5 * 1024 * 1024) return toast("Pictures can be up to 5 MB.");
                    setCrop(file);
                  }}
                />
              </label>
              {f.photo ? (
                <button type="button" className="link justify-self-start text-sm" onClick={removePhoto}>
                  Remove my picture, use a character
                </button>
              ) : null}
              <span className="text-xs">JPG, PNG or WebP, up to 5 MB.</span>
            </div>
          </div>
          {crop ? <PhotoCrop file={crop} onDone={upload} onCancel={() => setCrop(null)} /> : null}
          <fieldset className="grid gap-3">
            <legend className="text-sm font-semibold">Or pick a character{f.photo ? " (shows once you remove your picture)" : ""}</legend>
            <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6">
              {AVATARS.map((a) => {
                const on = (f.avatar ?? null) === a;
                return (
                  <li key={a}>
                    <button type="button" onClick={() => setF({ ...f, avatar: a })} aria-pressed={on} aria-label={a.replace(/^./, (c) => c.toUpperCase())} className="relative block w-full">
                      <span className={`block aspect-square overflow-hidden rounded-full ${on ? "ring-[3px] ring-mint" : "ring-1 ring-indigo/10"}`} style={{ background: AVATAR_BGS[(f.avatarBg as AvatarBg) ?? "lilac"] ?? AVATAR_BGS.lilac }}>
                        <img src={`/avatars/${a}.svg`} alt="" className="h-full w-full" loading="lazy" />
                      </span>
                      {on ? (
                        <span className="absolute -right-0.5 -top-0.5 grid h-6 w-6 place-items-center rounded-full bg-mint text-indigo">
                          <Icon name="check" size={14} />
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <fieldset className="flex flex-wrap items-center gap-3">
            <legend className="mb-2 text-sm font-semibold">Circle colour</legend>
            {(Object.keys(AVATAR_BGS) as AvatarBg[]).map((c) => (
              <button key={c} type="button" onClick={() => setF({ ...f, avatarBg: c })} aria-pressed={(f.avatarBg ?? "lilac") === c} aria-label={c} className={`h-10 w-10 rounded-full ${(f.avatarBg ?? "lilac") === c ? "ring-[3px] ring-indigo ring-offset-2" : "ring-1 ring-indigo/15"}`} style={{ background: AVATAR_BGS[c] }} />
            ))}
          </fieldset>
        </div>
      </Card>

      <Card title="About you">
        <div className="grid gap-4 sm:grid-cols-2">
          {input("name", "Name", undefined, "name")}
          {input("displayName", "Display name", "What others see on your comments.", "nickname")}
          {input("position", "Role", undefined, "organization-title")}
          {input("company", "Company", undefined, "organization")}
          {input("city", "City", undefined, "address-level2")}
        </div>
      </Card>

      <Card title="Links">
        <div className="grid gap-4 sm:grid-cols-2">
          {(["website", "linkedin", "instagram", "x"] as const).map((k) => (
            <label key={k} className="grid gap-1.5 text-sm font-semibold">
              {{ website: "Website", linkedin: "LinkedIn", instagram: "Instagram", x: "X" }[k]}
              <input className="field" inputMode="url" placeholder="https://…" value={f.links[k] ?? ""} maxLength={200} onChange={(e) => setF({ ...f, links: { ...f.links, [k]: e.target.value } })} />
            </label>
          ))}
        </div>
      </Card>

      <button type="submit" className="btn btn-main justify-self-start" disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

export function SettingsPanel({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const { api, signOut } = useAuth();
  const router = useRouter();
  const [newsletter, setNewsletter] = useState(me.profile.newsletter);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const providers = me.user.providers.length ? me.user.providers : ["email"];

  async function toggle(v: boolean) {
    setNewsletter(v);
    const r = await api("/api/me", { method: "PUT", body: JSON.stringify({ newsletter: v }) });
    toast(r.ok ? (v ? "You're on the newsletter." : "You're off the newsletter.") : "Couldn't save. Try again.");
    if (!r.ok) setNewsletter(!v);
    onSaved();
  }

  async function setPassword(e: FormEvent) {
    e.preventDefault();
    if (pw.length < MIN_PASSWORD) return toast(`Use at least ${MIN_PASSWORD} characters.`);
    setBusy("pw");
    const { error } = await supabase()!.auth.updateUser({ password: pw });
    setBusy(null);
    if (error) return toast(/reauth|recent/i.test(error.message) ? "For safety, sign out and back in, then try again." : /same|different/i.test(error.message) ? "Pick a password you haven't used here before." : "That didn't work. Try again.");
    setPw("");
    toast("Password saved.");
  }

  async function exportData() {
    setBusy("export");
    const r = await api("/api/me/export");
    setBusy(null);
    if (!r.ok) return toast("Couldn't make the file. Try again.");
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = "marketers-buffet-my-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove() {
    if (confirm !== "DELETE") return toast("Type DELETE to confirm.");
    setBusy("delete");
    const r = await api("/api/me/delete", { method: "POST", body: JSON.stringify({ confirm }) });
    const d = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return toast(d.message || "Couldn't delete the account. Try again.");
    await signOut();
    toast("Your account is deleted.", 5000);
    router.replace("/");
  }

  return (
    <div className="grid gap-5">
      <Card title="Emails">
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block font-semibold">Newsletter</span>
            <span className="block text-sm">{WORDING.accountSwitch.replace(/^Newsletter: /, "").replace(/^./, (c) => c.toUpperCase())}</span>
          </span>
          <input type="checkbox" role="switch" checked={newsletter} onChange={(e) => toggle(e.target.checked)} className="h-5 w-5 accent-[#1a0b4b]" />
        </label>
        <p className="mt-3 text-sm">Receipts, download links and booking emails always come, because they aren&apos;t marketing.</p>
      </Card>

      <Card title="Sign-in methods">
        <ul className="grid gap-2">
          <li className="flex items-center gap-3">
            <Icon name="mail" size={18} /> Email and password {providers.includes("email") ? <span className="rounded-full bg-mint px-2 py-0.5 text-xs font-bold">On</span> : <span className="text-sm">(set a password below to turn it on)</span>}
          </li>
          <li className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/tools/google.svg" alt="" width={18} height={18} /> Google {providers.includes("google") ? <span className="rounded-full bg-mint px-2 py-0.5 text-xs font-bold">On</span> : <span className="text-sm">(sign in with Google once, with this email, to turn it on)</span>}
          </li>
        </ul>
        <form onSubmit={setPassword} className="mt-4 grid max-w-md gap-2">
          <label className="text-sm font-semibold" htmlFor="acc-pw">
            {providers.includes("email") ? "Change password" : "Set a password"}
          </label>
          <div className="flex gap-2">
            <input id="acc-pw" type="password" autoComplete="new-password" className="field min-w-0 flex-1" placeholder={`At least ${MIN_PASSWORD} characters`} value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="submit" className="btn btn-second shrink-0" disabled={busy === "pw"}>
              {busy === "pw" ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </Card>

      <Card title="Your data">
        <p>Download everything the site keeps about you: profile, emails you agreed to, orders, downloads, calls, comments and requests.</p>
        <button type="button" className="btn btn-second btn-sm mt-4" onClick={exportData} disabled={busy === "export"}>
          {busy === "export" ? "Making the file…" : "Download my data"}
        </button>
      </Card>

      <Card title="Delete account">
        <p>
          This removes your profile, picture, saved pages, comments, requests, downloads, calls and newsletter subscription, then the account itself. It can&apos;t be undone. Payment records stay, because the law asks us to keep them, but they&apos;re no longer linked to an account. Download anything you bought first.
        </p>
        <div className="mt-4 flex max-w-md gap-2">
          <label className="sr-only" htmlFor="acc-del">
            Type DELETE to confirm
          </label>
          <input id="acc-del" className="field min-w-0 flex-1" placeholder="Type DELETE" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <button type="button" className="btn shrink-0 !bg-[#b3320b] !text-white" onClick={remove} disabled={confirm !== "DELETE" || busy === "delete"}>
            {busy === "delete" ? "Deleting…" : "Delete"}
          </button>
        </div>
      </Card>
    </div>
  );
}
