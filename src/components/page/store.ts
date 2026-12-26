"use client";
import { useSyncExternalStore } from "react";
import type { PageLayout, SiteLayout } from "@/content/page-layout";
import type { StickerMap } from "@/content/sticker-lib";

/*
 * What the page editor is showing. "live": the published page. "edit": inside the
 * editor's frame, updated by the editor window. "preview": a private draft link.
 */
export type Selected = { section?: string; slot?: string; sticker?: string };
export type EditState = { mode: "live" | "edit" | "preview"; layout?: PageLayout; site?: SiteLayout; copy: Record<string, string>; selected: Selected; stickers?: StickerMap };

let state: EditState = { mode: "live", copy: {}, selected: {} };
const subs = new Set<() => void>();

export const editStore = {
  get: () => state,
  set(patch: Partial<EditState>) {
    state = { ...state, ...patch };
    subs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    subs.add(f);
    return () => subs.delete(f);
  },
};

const server = (): EditState => ({ mode: "live", copy: {}, selected: {} });
export const useEdit = () => useSyncExternalStore(editStore.subscribe, editStore.get, server);

/** Tell the editor window something (only when inside its frame). */
export function toEditor(msg: Record<string, unknown>) {
  if (typeof window !== "undefined" && window.parent !== window) window.parent.postMessage({ mb: true, ...msg }, window.location.origin);
}
