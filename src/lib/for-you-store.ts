"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { cleanAnswers, type Answers } from "@/content/for-you";

/*
 * Where For you answers live (HANDOFF.md "Privacy"):
 *  - signed out: this browser only (localStorage)
 *  - signed in: the profile. Answers given before signing in move to the profile
 *    and leave the browser.
 * "Forget my answers" deletes both straight away.
 * Never sent to analytics or ad platforms, never used for pricing.
 */
const KEY = "mb-foryou-v1";
const SEEN = "mb-seen-v1";
const EVT = "mb:foryou";
type Api = (path: string, init?: RequestInit) => Promise<Response>;

const readLocal = () => {
  try {
    return cleanAnswers(JSON.parse(localStorage.getItem(KEY) || "null"));
  } catch {
    return null;
  }
};
const writeLocal = (a: Answers | null) => {
  try {
    if (a) localStorage.setItem(KEY, JSON.stringify(a));
    else localStorage.removeItem(KEY);
  } catch {}
};

/** Items this browser has opened (signed out), for "drop items they already finished". */
export function seenHere(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function markSeen(key: string) {
  try {
    localStorage.setItem(SEEN, JSON.stringify([key, ...seenHere().filter((k) => k !== key)].slice(0, 200)));
  } catch {}
}

// One request per signed-in user, shared by every component on the page.
let cache: { uid: string; p: Promise<{ answers: Answers | null; asked: boolean; done: string[] }> } | null = null;
function serverState(uid: string, api: Api) {
  if (!cache || cache.uid !== uid) {
    const p = (async () => {
      const r = await api("/api/me/for-you");
      const d = r.ok ? await r.json() : {};
      let answers = cleanAnswers(d.answers);
      const local = readLocal();
      if (!answers && local) {
        // Answered before signing in: move them to the profile.
        const put = await api("/api/me/for-you", { method: "PUT", body: JSON.stringify({ answers: local }) });
        if (put.ok) answers = local;
      }
      if (answers) writeLocal(null);
      return { answers, asked: Boolean(d.asked), done: Array.isArray(d.done) ? d.done : [] };
    })();
    cache = { uid, p };
    p.catch(() => (cache = null));
  }
  return cache.p;
}

export function useForYou() {
  const { session, ready: authReady, api } = useAuth();
  const uid = session?.user.id ?? null;
  const [state, setState] = useState<{ ready: boolean; answers: Answers | null; done: string[] }>({ ready: false, answers: null, done: [] });

  useEffect(() => {
    if (!authReady) return;
    let live = true;
    const load = () => {
      if (!uid) return setState({ ready: true, answers: readLocal(), done: seenHere() });
      serverState(uid, api)
        .then((s) => live && setState({ ready: true, answers: s.answers, done: s.done }))
        .catch(() => live && setState({ ready: true, answers: null, done: [] }));
    };
    load();
    window.addEventListener(EVT, load);
    return () => {
      live = false;
      window.removeEventListener(EVT, load);
    };
  }, [authReady, uid, api]);

  const save = useCallback(
    async (a: Answers) => {
      const clean = cleanAnswers(a)!;
      if (uid) {
        const r = await api("/api/me/for-you", { method: "PUT", body: JSON.stringify({ answers: clean }) });
        if (!r.ok) throw new Error("Couldn't save your answers. Try again.");
        cache = { uid, p: Promise.resolve({ answers: clean, asked: true, done: (await cache?.p.catch(() => null))?.done ?? [] }) };
      } else writeLocal(clean);
      window.dispatchEvent(new Event(EVT));
      return clean;
    },
    [uid, api],
  );

  const forget = useCallback(async () => {
    writeLocal(null);
    if (uid) {
      const r = await api("/api/me/for-you", { method: "DELETE" });
      if (!r.ok) throw new Error("Couldn't forget your answers. Try again.");
      cache = null;
    }
    window.dispatchEvent(new Event(EVT));
  }, [uid, api]);

  return { ...state, save, forget };
}

/** After signing in: true once, if this person was never asked and has no answers (the "once after sign up" prompt). */
export async function shouldAskAfterSignIn(uid: string, api: Api) {
  try {
    const s = await serverState(uid, api);
    if (s.asked || s.answers) return false;
    await api("/api/me/for-you", { method: "PUT", body: JSON.stringify({ asked: true }) });
    return true;
  } catch {
    return false;
  }
}
