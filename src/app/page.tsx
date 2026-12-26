import type { HomeData } from "@/components/home/Sections";
import { PageRenderer } from "@/components/page/PageRenderer";
import { getAiEdgeList, getAutomations, getCopy, getPosts, getTemplates, lines, photosFrom, siteFrom } from "@/lib/server/content";
import { getPageLayout } from "@/lib/server/pages";
import { getStickerMap } from "@/lib/server/stickers";
import { todayIST } from "@/lib/server/dates";

// Rebuilt at least every 5 minutes, and straight away when something is saved in the admin dashboard.
export const revalidate = 300;

/* Homepage, round 2 order: Banner, Blog, Automations, AI in Marketing, Templates,
   Masterclasses, Newsletter, Book a Call, About, Stickers, then the footer.
   The order, colours, words and stickers can be changed in the page editor. */
export default async function Home() {
  const [copy, posts, automations, aiEdge, templates, layout] = await Promise.all([getCopy(), getPosts(), getAutomations(), getAiEdgeList(), getTemplates(), getPageLayout("home")]);
  const stickers = await getStickerMap();
  // Cards need no page text: leave it out so the page stays light.
  const d: HomeData = {
    copy,
    site: siteFrom(copy),
    photos: photosFrom(copy),
    posts: posts.slice(0, 3).map((p) => ({ ...p, body: [], doc: undefined })),
    automations: automations.slice(0, 3).map((a) => ({ ...a, body: [], doc: undefined })),
    aiEdge: aiEdge.slice(0, 3).map((a) => ({ ...a, body: [], doc: undefined })),
    templates: templates.slice(0, 3).map((t) => ({ ...t, docAbove: undefined, docBelow: undefined })),
  };
  return <PageRenderer page="home" layout={layout} now={todayIST()} stickers={stickers} home={{ data: d, banner: { title: copy["home.hero.title"], line: copy["home.hero.line"], quick: lines(copy["buff.quick"]).slice(0, 4) } }} />;
}
