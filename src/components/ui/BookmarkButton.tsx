"use client";

import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { toast } from "./Toaster";
import type { Kind } from "@/content/types";

/** Bookmark on every card. Saving needs sign-in; saved items show in Account › Saved. */
export function BookmarkButton({ kind, slug, title, className = "" }: { kind: Kind; slug: string; title: string; className?: string }) {
  const { isSaved, toggleSave } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const on = isSaved(kind, slug);

  return (
    <button
      type="button"
      className={`relative z-[2] grid size-11 shrink-0 place-items-center rounded-full transition-[filter] duration-150 hover:brightness-95 ${on ? "bg-indigo text-white" : "bg-white text-indigo"} ${className}`}
      aria-pressed={on}
      aria-label={on ? `Remove "${title}" from saved` : `Save "${title}"`}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const r = await toggleSave(kind, slug);
        if (r === "signin") router.push(`/signin?next=${encodeURIComponent(path)}`);
        else toast(r === "saved" ? "Saved. Find it in your account." : "Removed from saved.");
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4" />
      </svg>
    </button>
  );
}
