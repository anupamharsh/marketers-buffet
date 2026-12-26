import "server-only";
import { unstable_cache } from "next/cache";
import { q } from "./db";
import { getTemplate } from "./content";
import { signedDownload } from "./storage";
import { STICKER_PACKS } from "@/content/stickers";
import { bundleDiscount } from "@/lib/pricing";
import { getEbook, getMasterclass, seatsLeft, seatsTaken } from "./events";
import { ebookLink } from "./links";
import { mcState, priceNow } from "@/content/events";

/*
 * What can be bought, and how buyers get their files.
 * Prices always come from here (the server), never from the browser.
 * Payment-gateway code stays in razorpay.ts, so swapping the gateway later
 * doesn't touch this file.
 */
export type ItemKind = "template" | "sticker_pack" | "masterclass" | "ebook";
const KINDS: ItemKind[] = ["template", "sticker_pack", "masterclass", "ebook"];
export type CartItem = { kind: ItemKind; slug: string };
export type OrderItem = CartItem & { name: string; amount: number /* paise */ };

export const MAX_ITEMS = 20;

/** The private storage key of a sticker pack zip (uploaded by scripts/stickers-upload.mjs). */
const packKey = (slug: string) => `sticker-packs/${slug}.zip`;

/**
 * Checks a cart from the browser and prices it. Unknown or free items are rejected; repeats are merged.
 * Masterclasses: a seat before the end (early-bird price until its date), the recording after it.
 * `member`: signed in, so early access to masterclass tickets applies.
 */
export async function priceItems(raw: unknown, member = false): Promise<OrderItem[] | null> {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_ITEMS) return null;
  const seen = new Set<string>();
  const out: OrderItem[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    const kind = r?.kind;
    const slug = typeof r?.slug === "string" ? r.slug : "";
    if (!KINDS.includes(kind as ItemKind) || !slug || seen.has(`${kind}:${slug}`)) continue;
    seen.add(`${kind}:${slug}`);
    if (kind === "masterclass") {
      const m = await getMasterclass(slug);
      if (!m) return null;
      const taken = (await seatsTaken([slug]))[slug] ?? 0;
      const state = mcState(m, seatsLeft(m, taken));
      if (state === "ended") {
        if (!m.recordingPrice || !m.recording) return null;
        out.push({ kind, slug, name: `${m.title} (recording)`, amount: m.recordingPrice * 100 });
        continue;
      }
      if (state === "soldout" || state === "cancelled") return null;
      if (m.publicFrom && Date.now() < Date.parse(m.publicFrom) && !member) return null;
      const price = priceNow(m);
      if (!price) return null;
      out.push({ kind, slug, name: `Masterclass: ${m.title}`, amount: price * 100 });
    } else if (kind === "ebook") {
      const e = await getEbook(slug);
      if (!e || e.price === null || !e.fileKey) return null;
      out.push({ kind, slug, name: `E-book: ${e.title}`, amount: e.price * 100 });
    } else if (kind === "sticker_pack") {
      const p = STICKER_PACKS.find((x) => x.slug === slug);
      if (!p) return null;
      out.push({ kind, slug, name: `${p.name} sticker pack`, amount: p.price * 100 });
    } else {
      const t = await getTemplate(slug);
      if (!t || t.price === null) return null;
      out.push({ kind: "template", slug, name: t.name, amount: t.price * 100 });
    }
  }
  return out.length ? out : null;
}

/** Subtotal, bundle discount (all 14 sticker packs: 20% off the packs), a coupon, and total, in paise. */
export function totals(items: OrderItem[], couponOff = 0) {
  const subtotal = items.reduce((n, i) => n + i.amount, 0);
  const packs = items.filter((i) => i.kind === "sticker_pack");
  const discount = bundleDiscount(
    packs.map((i) => i.slug),
    packs.reduce((n, i) => n + i.amount, 0),
  );
  const off = Math.min(couponOff, subtotal - discount);
  return { subtotal, bundle: discount, coupon: off, discount: discount + off, total: subtotal - discount - off };
}

/** Items in an order. Older template orders have no item rows, only template_slug. */
export async function itemsOfOrder(orderId: string): Promise<OrderItem[]> {
  const rows = await q<{ kind: ItemKind; slug: string; name: string; amount: number }>(
    `select i.kind, i.slug, i.name, i.amount from mb.order_items i join mb.orders o on o.id = i.order_id where o.razorpay_order_id = $1 order by i.id`,
    [orderId],
  );
  if (rows.length) return rows;
  const old = await q<{ template_slug: string | null; amount: number }>("select template_slug, amount from mb.orders where razorpay_order_id = $1", [orderId]);
  const t = old[0]?.template_slug ? await getTemplate(old[0].template_slug) : undefined;
  return t ? [{ kind: "template", slug: t.slug, name: t.name, amount: old[0].amount }] : [];
}

/**
 * Fresh signed download links (30 minutes) for the given items.
 * E-books go through the site, which stamps the buyer's email on the PDF (`email`).
 * Masterclasses: the slides, once the session has started.
 */
export async function linksFor(items: CartItem[], email?: string | null) {
  const out: { label: string; url: string }[] = [];
  for (const i of items) {
    if (i.kind === "masterclass") {
      const m = await getMasterclass(i.slug);
      if (m?.slidesKey && Date.now() >= Date.parse(m.startsAt)) out.push({ label: `Slides: ${m.title}`, url: await signedDownload(m.slidesKey, m.slidesKey.split("/").pop() || "slides", 60 * 30) });
    } else if (i.kind === "ebook") {
      const e = await getEbook(i.slug);
      if (e?.fileKey && email) out.push({ label: `${e.title} (${e.formats[0] ?? "PDF"})`, url: ebookLink(e.slug, email) });
    } else if (i.kind === "sticker_pack") {
      const p = STICKER_PACKS.find((x) => x.slug === i.slug);
      if (p) out.push({ label: `${p.name} sticker pack (zip)`, url: await signedDownload(packKey(p.slug), `marketers-buffet-${p.slug}-stickers.zip`, 60 * 30) });
    } else {
      const t = await getTemplate(i.slug);
      if (t) for (const f of t.files) out.push({ label: f.label, url: await signedDownload(f.key, f.key.split("/").pop() || "download", 60 * 30) });
    }
  }
  return out;
}

/** True when this person has a paid order containing the item (by account or by the email they paid with). */
export async function owns(item: CartItem, user: { id: string; email: string | null }) {
  const rows = await q(
    `select 1 from mb.orders o
     where o.status = 'paid' and (o.user_id = $3 or lower(o.email) = lower($4))
       and (exists (select 1 from mb.order_items i where i.order_id = o.id and i.kind = $1 and i.slug = $2)
            or ($1 = 'template' and o.template_slug = $2))
     limit 1`,
    [item.kind, item.slug, user.id, user.email ?? ""],
  );
  return rows.length > 0;
}

/** How many times each template was downloaded or bought (for "most downloaded"). Cached 5 minutes. */
export const templateCounts = unstable_cache(
  async (): Promise<Record<string, number>> => {
    const rows = await q<{ slug: string; n: number }>(
      `select slug, sum(n)::int as n from (
         select template_slug as slug, count(*) as n from mb.downloads group by 1
         union all
         select coalesce(i.slug, o.template_slug) as slug, count(*) from mb.orders o left join mb.order_items i on i.order_id = o.id
         where o.status = 'paid' and coalesce(i.kind, 'template') = 'template' group by 1
       ) x where slug is not null group by slug`,
    ).catch(() => []);
    return Object.fromEntries(rows.map((r) => [r.slug, r.n]));
  },
  ["mb-template-counts"],
  { revalidate: 300 },
);
