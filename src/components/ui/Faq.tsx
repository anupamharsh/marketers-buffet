/** Questions that open on tap (native details/summary, so they work without JavaScript). */
export function Faq({ items, className = "" }: { items: { q: string; a: string }[]; className?: string }) {
  return (
    <div className={`grid max-w-[860px] gap-3 ${className}`}>
      {items.map((f) => (
        <details key={f.q} className="card group !bg-white px-6 py-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-extrabold">
            {f.q}
            <span aria-hidden className="text-xl transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="pb-2 pt-1">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
