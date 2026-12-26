"use client";
import { useEffect, useId, useState } from "react";
import type { Kind } from "@/content/types";

/** "Did this help?" at the end of each piece: yes or no, then one optional line. */
export function Helpful({ kind, slug }: { kind: Kind; slug: string }) {
  const id = useId();
  const key = `mb-helpful:${kind}:${slug}`;
  const [state, setState] = useState<"ask" | "line" | "done">("ask");
  const [yes, setYes] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    try {
      if (localStorage.getItem(key)) setState("done");
    } catch {}
  }, [key]);
  async function send(v: boolean, line = "") {
    await fetch("/api/helpful", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, slug, yes: v, note: line }) }).catch(() => {});
    try {
      localStorage.setItem(key, v ? "yes" : "no");
    } catch {}
  }
  if (state === "done")
    return (
      <p role="status" className="font-bold">
        Thanks. That helps decide what to improve.
      </p>
    );
  if (state === "line")
    return (
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(Boolean(yes), note.trim());
          setState("done");
        }}
      >
        <label htmlFor={`${id}-n`} className="font-bold">
          {yes ? "Thanks. What was most useful? (optional)" : "Sorry about that. What was missing? (optional)"}
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input id={`${id}-n`} className="field min-w-0 flex-1" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" className="btn btn-main shrink-0">
            {note.trim() ? "Send" : "Skip"}
          </button>
        </div>
      </form>
    );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="h4 mr-2">Did this help?</p>
      {[true, false].map((v) => (
        <button
          key={String(v)}
          type="button"
          className="btn btn-second btn-sm min-w-[84px]"
          onClick={() => {
            setYes(v);
            void send(v);
            setState("line");
          }}
        >
          {v ? "Yes" : "No"}
        </button>
      ))}
    </div>
  );
}
