"use client";
import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { track } from "@/lib/analytics";
import type { Kind } from "@/content/types";

/**
 * On every detail page: the analytics read event, Account › Recently viewed when
 * signed in, and the anonymous daily read count (Buff AI suggests popular pieces).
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
  useEffect(() => {
    // How far down the page the reader got (tenths), sent once a day when they leave.
    if (kind === "stickers") return;
    const key = `${kind}:${slug}`;
    const day = new Date().toISOString().slice(0, 10);
    try {
      const sent = JSON.parse(localStorage.getItem("mb-scroll-day") || "{}") as { day?: string; keys?: string[] };
      if (sent.day === day && sent.keys?.includes(key)) return;
    } catch {}
    const start = Date.now();
    let max = 0;
    let done = false;
    const measure = () => {
      const body = document.getElementById("article-body") ?? document.body;
      const r = body.getBoundingClientRect();
      const seen = (window.innerHeight - r.top) / Math.max(1, r.height);
      max = Math.max(max, Math.min(1, Math.max(0, seen)));
    };
    const send = () => {
      if (done) return;
      done = true;
      measure();
      try {
        const sent = JSON.parse(localStorage.getItem("mb-scroll-day") || "{}") as { day?: string; keys?: string[] };
        const keys = sent.day === day ? (sent.keys ?? []) : [];
        localStorage.setItem("mb-scroll-day", JSON.stringify({ day, keys: [...keys, key].slice(-200) }));
      } catch {}
      const body = JSON.stringify({ kind, slug, b: Math.floor(max * 10), real: max >= 0.6 && Date.now() - start >= 30_000 });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/reads/scroll", new Blob([body], { type: "application/json" }));
      else fetch("/api/reads/scroll", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    };
    const hide = () => document.visibilityState === "hidden" && send();
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", send);
    return () => {
      window.removeEventListener("scroll", measure);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", send);
      send();
    };
  }, [kind, slug]);
  return null;
}
