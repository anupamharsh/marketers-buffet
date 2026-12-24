import { plain } from "@/lib/text";

type H = { id: string; text: string; level: number };

/** "On this page" (design 07): a plain list with a 3px line under the label. Left column on desktop (sticky), above the text on phone. */
export function Toc({ items }: { items: H[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="On this page" className="lg:sticky lg:top-8">
      <p className="label border-b-[3px] border-indigo pb-2">On this page</p>
      <ol className="mt-3 grid gap-0.5">
        {items.map((h) => (
          <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
            <a href={`#${h.id}`} className="link-quiet inline-flex min-h-10 items-center py-1 text-[0.95rem] font-bold leading-snug lg:text-[0.9rem]">
              {plain(h.text)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
