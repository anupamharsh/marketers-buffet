import type { Block, Kind } from "@/content/types";
import { blocksToDoc, type Doc as DocT } from "@/content/doc";
import { applyRules, getStickerMap, getStickerRules, rulesFor } from "@/lib/server/stickers";
import { todayIST } from "@/lib/server/dates";
import { Blocks } from "./Blocks";
import { Doc } from "./Doc";

/**
 * An item's page text on the site, with its stickers and any sticker rules for it.
 * Older pages (blocks) are shown through the editor's format when a rule applies;
 * they look the same.
 */
export async function ItemBody({ item, page, kind, slug, category, noRules, doc: only }: { item?: { doc?: DocT; body?: Block[] }; doc?: DocT; page: string; kind: Kind; slug: string; category?: string; noRules?: boolean }) {
  const [stickers, all] = await Promise.all([getStickerMap(), getStickerRules()]);
  const today = todayIST();
  const rules = noRules ? [] : rulesFor(all, kind, slug, category, today);
  let doc = only ?? item?.doc;
  if (!doc && rules.length && item?.body) doc = blocksToDoc(item.body);
  if (!doc) return <Blocks blocks={item?.body ?? []} page={page} />;
  return <Doc doc={applyRules(doc, rules)} page={page} stickers={stickers} today={today} />;
}
