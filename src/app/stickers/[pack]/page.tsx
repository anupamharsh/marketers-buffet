/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { STICKER_PACKS } from "@/content/stickers";
import { ShopHeader } from "@/components/stickers/ShopHeader";
import { BuyPack } from "@/components/stickers/BuyPack";
import { TrackView } from "@/components/article/TrackView";
import { BUNDLE, BUNDLE_PERCENT, PACK_COUNT, rupees } from "@/lib/pricing";
import { getPack, mm, packTone, TILE_TONES } from "@/components/stickers/data";

type Props = { params: Promise<{ pack: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return STICKER_PACKS.map((p) => ({ pack: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPack((await params).pack);
  if (!p) return {};
  const title = `${p.name} sticker pack`;
  const description = `${p.line} 14 print-ready stickers, ₹${p.price}, digital download.`;
  return {
    title,
    description,
    alternates: { canonical: `/stickers/${p.slug}` },
    openGraph: { title, description, images: [{ url: `/stickers/share/${p.slug}.jpg`, width: 1200, height: 630, alt: `${p.name}: four of the stickers` }] },
  };
}

const PRINT = [
  ["Standard size", "70 mm on the longest side"],
  ["Other sizes", "50 mm for phones, 90 mm for bottles and helmets"],
  ["Files", "CMYK PDF, 600 dpi transparent PNG, vector SVG"],
  ["Sheets", "Two A4 pages, with and without a cut line"],
  ["Cut line", "Spot colour named CutContour, ready for print shops"],
  ["Best material", "White vinyl with matte or gloss lamination"],
  ["Guide", "A PDF with every size and printing steps"],
  ["Use", "Print for yourself or your team. No reselling"],
];

/**
 * One pack (design 18): the four free stickers, the ten hidden ones as plain
 * shapes, every size, print details and Buy the pack. Hidden sticker names
 * are never sent to the page; they are "Secret sticker 1" to "10".
 */
export default async function PackPage({ params }: Props) {
  const p = getPack((await params).pack);
  if (!p) notFound();
  const tone = packTone(p.slug);
  // The hidden-shapes band is lilac (design 18), or mint when the pack itself is lilac.
  const hiddenTone = tone === "lilac" ? "mint" : "lilac";
  return (
    <div data-own-header>
      <TrackView kind="stickers" slug={p.slug} title={p.name} />
      <section className={`band on-${tone}`} aria-labelledby="pack-title">
        <ShopHeader back={{ href: "/stickers", label: "All sticker packs" }} />
        <div className="shell grid items-center gap-10 pb-14 pt-6 md:grid-cols-2 md:gap-12 md:pb-16">
          <ul className="soft grid grid-cols-2 gap-3 bg-white p-4 sm:gap-4 sm:p-5" aria-label="Four of the stickers in this pack">
            {p.free.map((s, i) => (
              <li key={s.id} className={`soft grid aspect-square place-items-center p-3 ${TILE_TONES[i % TILE_TONES.length]}`}>
                <img src={s.src} alt={s.name} width={220} height={220} className="h-full w-full object-contain" />
              </li>
            ))}
          </ul>
          <div>
            <h1 id="pack-title" className="h1">
              {p.name}
            </h1>
            <p className="mt-3">{p.line}</p>
            <p className="h2 mt-6">₹{p.price}</p>
            <div className="mt-5">
              <BuyPack slug={p.slug} name={p.name} price={p.price} />
            </div>
            <p className="mt-5 max-w-[420px] text-[0.95rem]">14 stickers, as a digital download. No refunds once downloaded. Print them at home or at any print shop.</p>
            <p className="mt-3 max-w-[420px] text-[0.95rem] font-bold">
              Or{" "}
              <Link href="/stickers#bundle" className="link">
                get all {PACK_COUNT} packs for {rupees(BUNDLE.price)}
              </Link>
              , {BUNDLE_PERCENT}% off.
            </p>
          </div>
        </div>
      </section>

      <section className={`band on-${hiddenTone} pad`} aria-labelledby="hidden-title">
        <div className="shell">
          <h2 id="hidden-title" className="h2">
            {p.hidden.length} more, only in the pack
          </h2>
          <p className="mt-3">You can see the shapes. The jokes stay secret until you own them.</p>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
            {p.hidden.map((h, i) => (
              <li key={h.src} className="soft grid aspect-square place-items-center bg-indigo p-3">
                <img src={h.src} alt={`Secret sticker ${i + 1}, shape only`} width={160} height={160} loading="lazy" className="h-full w-full object-contain" />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band on-offwhite pad">
        <div className="shell grid gap-12 md:grid-cols-2">
          <div>
            <h2 className="h2">Sizes</h2>
            <p className="mt-3">Measured from cut edge to cut edge, at standard size.</p>
            <table className="mt-6 w-full border-collapse text-left text-[0.95rem]">
              <thead>
                <tr className="border-b border-indigo/14">
                  <th scope="col" className="py-2.5 font-extrabold">
                    Sticker
                  </th>
                  <th scope="col" className="py-2.5 text-right font-extrabold">
                    Width x height
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...p.free.map((s) => ({ label: s.name, w: s.w, h: s.h })), ...p.hidden.map((h, i) => ({ label: `Secret sticker ${i + 1}`, w: h.w, h: h.h }))].map((r) => (
                  <tr key={r.label} className="border-b border-indigo/14">
                    <td className="py-2.5 pr-4">{r.label}</td>
                    <td className="whitespace-nowrap py-2.5 text-right">{mm(r.w, r.h)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h2 className="h2">Print details</h2>
            <dl className="mt-6 border-t border-indigo/14 text-[0.95rem]">
              {PRINT.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(110px,0.35fr)_1fr] gap-4 border-b border-indigo/14 py-3">
                  <dt className="font-extrabold">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </div>
  );
}
