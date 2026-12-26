import type { Metadata } from "next";
import { EditablePage } from "@/components/page/EditablePage";
import { STICKER_PACKS } from "@/content/stickers";
import { ShopHeader } from "@/components/stickers/ShopHeader";
import { ShopGrid } from "@/components/stickers/ShopGrid";
import { BuyAll } from "@/components/stickers/BuyAll";
import { Heading } from "@/components/ui/SectionHeader";

export const metadata: Metadata = {
  title: "Sticker packs",
  description: `${STICKER_PACKS.length} sticker packs for marketers, freelancers and founders. 14 stickers each, ₹39 a pack, print-ready files.`,
  alternates: { canonical: "/stickers" },
  openGraph: { images: [{ url: "/stickers/share/internet-things.jpg", width: 1200, height: 630, alt: "Marketers Buffet sticker packs" }] },
};

const GET = [
  { title: "Exact sizes", text: "Every sticker is 70 mm on its longest side. The size of each one is listed.", tone: "bg-lilac" },
  { title: "Print shop files", text: "CMYK PDFs with a cut line, on A4 sheets and one per page.", tone: "bg-mint" },
  { title: "Home files", text: "A4 pages for sticker paper, plus 600 dpi transparent PNGs.", tone: "bg-yellow" },
  { title: "Any size you want", text: "Vector SVGs, and a guide for printing at 50, 70 or 90 mm.", tone: "bg-pink" },
];

/** Sticker shop (design 17): pink, all 14 packs with mood filters, then what's in every pack. */
export default function StickersPage() {
  return (
    <EditablePage
      page="stickers"
      slots={{
        body: (
    <div data-own-header>
      <section className="band on-pink" aria-labelledby="shop-title">
        <ShopHeader back={{ href: "/", label: "Back to the homepage" }} />
        <div className="shell pb-16 pt-8 md:pb-20 md:pt-10">
          <Heading as="h1" id="shop-title" name="Stickers" tagline="Proud days. Meeting days." />
          <p className="mt-4 max-w-[460px]">14 packs, 14 stickers each, ₹39 a pack. You get print-ready files to print at home or at any print shop.</p>
          <div className="mt-7">
            <ShopGrid />
          </div>
          <div className="mt-10">
            <BuyAll />
          </div>
        </div>
      </section>
      <section className="band on-offwhite pad" aria-labelledby="get-title">
        <div className="shell">
          <h2 id="get-title" className="h2">
            What you get in every pack
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GET.map((g) => (
              <li key={g.title} className={`soft p-5 ${g.tone}`}>
                <h3 className="h4">{g.title}</h3>
                <p className="mt-2 text-[0.95rem]">{g.text}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[560px] text-[0.95rem]">This is a digital download. Nothing is posted to you. You can print as many as you like for yourself, but not sell them.</p>
        </div>
      </section>
    </div>
        ),
      }}
    />
  );
}
