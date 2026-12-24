"use client";
import { useMemo, type ReactNode } from "react";
import type { Fit } from "@/content/for-you";
import { answered } from "@/content/for-you";
import { rank } from "@/lib/for-you";
import { useForYou } from "@/lib/for-you-store";

/**
 * Re-orders cards that are already on the page by the visitor's For you answers
 * (HANDOFF.md: answers re-order the homepage Blog and Templates cards and the
 * related block). The server renders a slightly larger pool; without answers
 * the first `show` cards appear in their normal order, so nothing jumps.
 */
export function PicksOrder({ keys, fits, show, children }: { keys: string[]; fits: Record<string, { fit: Fit; words: string; popular: number }>; show: number; children: ReactNode[] }) {
  const { answers } = useForYou();
  const order = useMemo(() => {
    const idx = keys.map((_, i) => i);
    if (!answered(answers)) return idx.slice(0, show);
    const items = keys.map((k, i) => ({ i, ...(fits[k] ?? { fit: { topics: [], goals: [], who: [] }, words: "", popular: 0 }), popular: 0 }));
    return rank(items, answers!)
      .slice(0, show)
      .map((x) => x.i);
  }, [keys, fits, show, answers]);
  return <>{order.map((i) => children[i])}</>;
}
