"use client";
import { useEffect, useState } from "react";

/**
 * The cart (handoff: "Let people add several packs to one order", because
 * gateway fees eat into small ₹39 orders). Kept in localStorage; prices are
 * always worked out again on the server at checkout.
 */
export type CartKind = "sticker_pack";
export type CartLine = { kind: CartKind; slug: string };

const KEY = "mb-cart-v1";
const CHANGED = "mb:cart";
export const OPEN_CART = "mb:cart-open";

export function readCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((l) => l && l.kind === "sticker_pack" && typeof l.slug === "string").slice(0, 20) : [];
  } catch {
    return [];
  }
}

function write(lines: CartLine[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

export const cart = {
  add(line: CartLine) {
    const now = readCart();
    if (!now.some((l) => l.kind === line.kind && l.slug === line.slug)) write([...now, line]);
  },
  /** Adds every given line that isn't in the cart yet (used by "Add all 14 packs"). */
  addMany(lines: CartLine[]) {
    const now = readCart();
    write([...now, ...lines.filter((l) => !now.some((x) => x.kind === l.kind && x.slug === l.slug))].slice(0, 20));
  },
  remove(line: CartLine) {
    write(readCart().filter((l) => !(l.kind === line.kind && l.slug === line.slug)));
  },
  clear() {
    write([]);
  },
  open() {
    window.dispatchEvent(new Event(OPEN_CART));
  },
};

/** The cart, kept in sync across components and tabs. Empty on the server and first render. */
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  useEffect(() => {
    const sync = () => setLines(readCart());
    sync();
    window.addEventListener(CHANGED, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGED, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return lines;
}
