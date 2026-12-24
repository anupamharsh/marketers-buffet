"use client";
import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { track } from "@/lib/analytics";
import { markSeen } from "@/lib/for-you-store";
import type { Kind } from "@/content/types";

/**
 * On every detail page: the analytics read event, Account › Recently viewed when
 * signed in, the anonymous daily read count (For you "most read"), and this
 * browser's list of opened items (For you drops what you already read).
 */
export function TrackView({ kind, slug, title }: { kind: Kind | "stickers"; slug: string; title: string }) {
  const { session, api } = useAuth();
  useEffect(() => {
    if (kind !== "templates" && kind !== "stickers") track({ event: "post_read", post_title: title, kind });
  }, [kind, title]);
  useEffect(() => {
    if (!session || kind === "stickers") return;
    api("/api/me/views", { method: "POST", body: JSON.stringify({ kind, slug }) }).catch(() => {});
  }, [session, api, kind, slug]);
  useEffect(() => {
    const key = `${kind}:${slug}`;
    if (!session) markSeen(key);
    // Count once a day per browser.
    const day = new Date().toISOString().slice(0, 10);
    try {
      const sent = JSON.parse(localStorage.getItem("mb-read-day") || "{}") as { day?: string; keys?: string[] };
      const keys = sent.day === day ? (sent.keys ?? []) : [];
      if (keys.includes(key)) return;
      localStorage.setItem("mb-read-day", JSON.stringify({ day, keys: [...keys, key].slice(-200) }));
    } catch {}
    fetch("/api/reads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, slug }), keepalive: true }).catch(() => {});
  }, [session, kind, slug]);
  return null;
}
