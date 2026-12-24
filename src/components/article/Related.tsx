import type { ReactNode } from "react";
import type { Tone } from "@/content/site";

/** "Related" block of 3 items at the end of every detail page (functional spec). One flat colour band. */
export function Related({ title, tone = "offwhite", children }: { title: string; tone?: Tone; children: ReactNode[] }) {
  if (!children.length) return null;
  return (
    <section className={`band on-${tone} pad border-t-[5px] border-indigo`} aria-labelledby="related-title">
      <div className="shell">
        <h2 id="related-title" className="h2">
          {title}
        </h2>
        <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {children.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Picks up to n related items: same group first, then the newest others. */
export function pickRelated<T extends { slug: string; date: string }>(all: T[], current: T, same: (x: T) => boolean, n = 3) {
  const others = all.filter((x) => x.slug !== current.slug).sort((a, b) => b.date.localeCompare(a.date));
  return [...others.filter(same), ...others.filter((x) => !same(x))].slice(0, n);
}
