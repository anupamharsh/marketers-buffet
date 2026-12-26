import Link from "next/link";
import Image from "next/image";
import { CardArt } from "@/components/ui/CardArt";
import { formatPrice } from "@/lib/text";
import { mcState, priceNow, whenIST, type McState, type PublicMasterclass } from "@/content/events";

export const STATE_LABEL: Record<McState, string> = { upcoming: "Upcoming", few: "Few seats left", soldout: "Sold out", live: "Live now", ended: "Ended", cancelled: "Cancelled" };

/** Event card (functional spec): cover, title, guest, date in IST, length, price, seats left at 10 or fewer, language. */
export function McCard({ m, left, sample = false, h = 3 }: { m: PublicMasterclass; left: number | null; sample?: boolean; h?: 2 | 3 }) {
  const H = h === 2 ? "h2" : "h3";
  const state = sample ? "upcoming" : mcState(m, left);
  const price = priceNow(m);
  const early = !sample && price < m.price;
  return (
    <article className="card group relative flex h-full flex-col">
      <div className="relative">
        <CardArt kind="masterclasses" seed={m.slug} image={m.cover} className="aspect-[16/9]" />
        <span className={`pill pill-sm absolute left-4 top-4 ${sample ? "!bg-white" : state === "live" ? "!bg-pink" : "!bg-white"}`}>{sample ? "Sample" : STATE_LABEL[state]}</span>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="label">{sample ? "Coming soon" : whenIST(m.startsAt)}</p>
        <H className="h4 mt-2 text-[1.3rem] leading-[1.2] tracking-[-0.02em]">
          <Link href={`/masterclasses/${m.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {m.title}
          </Link>
        </H>
        <div className="mt-3 flex items-center gap-3">
          {m.guest.photo?.src ? (
            <Image src={m.guest.photo.src} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" unoptimized={!/supabase\.co/.test(m.guest.photo.src)} />
          ) : (
            <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-lilac font-extrabold">
              {m.guest.name.slice(0, 1)}
            </span>
          )}
          <span className="text-[0.95rem] leading-tight">
            <span className="block font-bold">{m.guest.name}</span>
            {m.guest.role}
          </span>
        </div>
        <p className="mt-3 text-[0.9rem] font-semibold">
          {m.minutes} minutes · {m.language}
          {left !== null && left > 0 && left <= 10 && state !== "ended" ? ` · ${left} seat${left === 1 ? "" : "s"} left` : ""}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span className="h4">
            {early ? (
              <>
                {formatPrice(price)} <s className="text-[0.9rem] font-semibold opacity-70">{formatPrice(m.price)}</s>
              </>
            ) : (
              formatPrice(m.price)
            )}
          </span>
          <span className="btn btn-main btn-sm pointer-events-none" aria-hidden>
            {sample ? "See the format" : state === "ended" ? "See the session" : state === "soldout" ? "Join the waitlist" : "Reserve a seat"}
          </span>
        </div>
      </div>
    </article>
  );
}
