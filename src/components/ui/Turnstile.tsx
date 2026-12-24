"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
    __mbTurnstile?: Promise<void>;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

function load() {
  if (window.turnstile) return Promise.resolve();
  if (!window.__mbTurnstile) {
    window.__mbTurnstile = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("turnstile"));
      document.head.appendChild(s);
    });
  }
  return window.__mbTurnstile;
}

export type TurnstileHandle = {
  token: () => string;
  /** Resolves with the token once the check has finished (up to ~12s), or "" if it never does. */
  wait: () => Promise<string>;
  reset: () => void;
};

/**
 * Cloudflare Turnstile (managed mode): invisible for most visitors, a checkbox
 * only when someone looks suspicious. Renders nothing if no site key is set.
 */
export const Turnstile = forwardRef<TurnstileHandle, { theme?: "light" | "dark" | "auto" }>(function Turnstile({ theme = "light" }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const tok = useRef("");
  const err = useRef("");

  useImperativeHandle(ref, () => ({
    token: () => tok.current,
    wait: async () => {
      // No site key configured (local dev): nothing to wait for.
      if (!SITE_KEY) return "";
      for (let i = 0; i < 60 && !tok.current && !err.current; i++) await new Promise((r) => setTimeout(r, 200));
      if (tok.current) return tok.current;
      // Tell the server what went wrong in the browser, so it can be reported.
      return err.current ? `widget-error:${err.current}` : "widget-timeout";
    },
    reset: () => {
      tok.current = "";
      err.current = "";
      if (id.current) window.turnstile?.reset(id.current);
    },
  }));

  useEffect(() => {
    if (!SITE_KEY || !box.current) return;
    let alive = true;
    load()
      .then(() => {
        if (!alive || !box.current || !window.turnstile) return;
        id.current = window.turnstile.render(box.current, {
          sitekey: SITE_KEY,
          theme,
          appearance: "interaction-only",
          callback: (t: string) => {
            tok.current = t;
            err.current = "";
          },
          "expired-callback": () => (tok.current = ""),
          "error-callback": (code: unknown) => {
            err.current = String(code ?? "error");
            return true;
          },
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (id.current) window.turnstile?.remove(id.current);
    };
  }, [theme]);

  return <div ref={box} className="empty:hidden" />;
});
