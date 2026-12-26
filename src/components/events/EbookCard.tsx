import Link from "next/link";
import { CardArt } from "@/components/ui/CardArt";
import { formatPrice } from "@/lib/text";
import type { PublicEbook } from "@/content/events";

/** E-book card: cover, title, promise, author, pages, format, price or Free. */
export function EbookCard({ e, h = 3 }: { e: PublicEbook; h?: 2 | 3 }) {
  const H = h === 2 ? "h2" : "h3";
  return (
    <article className="card group relative flex h-full flex-col">
      <CardArt kind="masterclasses" seed={e.slug} image={e.cover} className="aspect-[2/3]" place="bottom" />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="label">
          {e.topic} · {e.pages ? `${e.pages} pages · ` : ""}
          {e.formats.join(", ")}
        </p>
        <H className="h4 mt-2 text-[1.25rem] leading-[1.2] tracking-[-0.02em]">
          <Link href={`/masterclasses/ebooks/${e.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {e.title}
          </Link>
        </H>
        <p className="mt-2 text-[0.95rem]">{e.promise}</p>
        <p className="mt-2 text-[0.85rem] font-semibold">By {e.author}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span className="h4">{e.price === null ? "Free" : formatPrice(e.price)}</span>
          <span className="btn btn-main btn-sm pointer-events-none" aria-hidden>
            Get it
          </span>
        </div>
      </div>
    </article>
  );
}
