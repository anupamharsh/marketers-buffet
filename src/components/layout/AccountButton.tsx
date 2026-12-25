"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";

/*
 * Account button in the menu bar (round 2 "Signed in or not"):
 *  - Signed out: white pill, person icon, "Sign in". Comes back to this page after.
 *  - Signed in: their picture in a 40px circle with a 3px mint ring, first name on
 *    wide screens, and a menu. No picture: one of the 24 profile characters, picked
 *    from their account id so it stays the same.
 *  - Right after signing in: "You're in, [first name]." for 4 seconds.
 */

export const AVATARS = ["fox", "owl", "frog", "panda", "bear", "rabbit", "penguin", "koala", "tiger", "octopus", "whale", "dino", "robot", "monster", "cactus", "mushroom", "star", "moon", "cloud", "planet", "bulb", "camera", "cassette", "floppy"];
export const JUST_SIGNED_IN = "mb-just-signed-in";

function pick(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATARS[h % AVATARS.length];
}

const MENU = [
  { href: "/account?tab=saved", label: "My library" },
  { href: "/account?tab=purchases", label: "Purchases" },
  { href: "/account?tab=calls", label: "Calls" },
  { href: "/account?tab=settings", label: "Profile" },
  { href: "/account?tab=settings", label: "Settings" },
];

export function AccountButton() {
  const { session, ready, signOut } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const meta = (session?.user.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string; picture?: string };
  const email = session?.user.email ?? "";
  const full = (meta.full_name || meta.name || "").trim();
  const first = (full.split(/\s+/)[0] || email.split("@")[0].split(/[._+-]/)[0] || "there").replace(/^./, (c) => c.toUpperCase());
  const picture = meta.avatar_url || meta.picture || "";

  useEffect(() => {
    if (!session) return;
    try {
      if (sessionStorage.getItem(JUST_SIGNED_IN)) {
        sessionStorage.removeItem(JUST_SIGNED_IN);
        toast(`You're in, ${first}.`, 4000);
      }
    } catch {}
  }, [session, first]);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!ready) return <span className="inline-block size-11" aria-hidden />;

  if (!session) {
    const next = path && path !== "/signin" ? `?next=${encodeURIComponent(path)}` : "";
    return (
      <Link href={`/signin${next}`} className="pill !min-h-11 shrink-0 !px-3 sm:!px-4" aria-label="Sign in">
        <Icon name="user" size={18} />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={`${id}-menu`} aria-label={`Your account, ${first}`} className="flex items-center gap-2 rounded-full">
        <span className="block size-10 overflow-hidden rounded-full bg-white ring-[3px] ring-mint">
          <img src={picture || `/avatars/${pick(session.user.id)}.svg`} alt="" width={40} height={40} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        </span>
        <span className="small hidden xl:inline">{first}</span>
      </button>
      {open ? (
        <div id={`${id}-menu`} className="absolute right-0 top-[calc(100%+10px)] z-[70] w-[240px] overflow-hidden rounded-[20px] bg-white text-indigo shadow-[0_12px_32px_rgb(26_11_75/0.18)]">
          <div className="border-b border-indigo/10 px-4 py-3">
            <p className="font-extrabold leading-tight">{full || first}</p>
            <p className="truncate text-[0.85rem] font-semibold text-indigo/70">{email}</p>
          </div>
          <ul className="py-1.5">
            {MENU.map((m) => (
              <li key={m.label}>
                <Link href={m.href} className="block px-4 py-2.5 text-[0.95rem] font-bold hover:bg-offwhite">
                  {m.label}
                </Link>
              </li>
            ))}
            <li className="border-t border-indigo/10">
              <button
                type="button"
                className="block w-full px-4 py-2.5 text-left text-[0.95rem] font-bold hover:bg-offwhite"
                onClick={async () => {
                  await signOut();
                  router.refresh();
                }}
              >
                Sign out
              </button>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}
