import type { ReactNode } from "react";
import type { PageKey } from "@/content/page-layout";
import { getPageLayout } from "@/lib/server/pages";
import { getStickerMap } from "@/lib/server/stickers";
import { todayIST } from "@/lib/server/dates";
import { PageRenderer } from "./PageRenderer";
import type { HeaderData } from "./Ready";

/** A page the page editor can change: its header and fixed parts, in the saved order, with stickers and added sections. */
export async function EditablePage({ page, header, slots }: { page: PageKey; header?: HeaderData; slots: Record<string, ReactNode> }) {
  const [layout, stickers] = await Promise.all([getPageLayout(page), getStickerMap()]);
  return <PageRenderer page={page} layout={layout} now={todayIST()} header={header} slots={slots} stickers={stickers} />;
}
