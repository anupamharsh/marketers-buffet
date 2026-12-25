import { Banner } from "@/components/home/Banner";
import { AboutSection, AiSection, AutomationsSection, BlogSection, MasterclassSection, NewsletterAndCall, TemplatesSection, type HomeData } from "@/components/home/Sections";
import { getFits } from "@/lib/server/for-you";
import { StickerFooter } from "@/components/stickers/StickerFooter";
import { getAiEdgeList, getAutomations, getCopy, getPosts, getTemplates, lines, photosFrom, siteFrom } from "@/lib/server/content";

// Rebuilt at least every 5 minutes, and straight away when something is saved in the admin dashboard.
export const revalidate = 300;

/* Homepage, in the order of design 01: Banner, Blog, Automations, AI in Marketing,
   Templates, Masterclasses, Newsletter + Book a call, About, then the sticker footer (design 06). */
export default async function Home() {
  const [copy, posts, automations, aiEdge, templates] = await Promise.all([getCopy(), getPosts(), getAutomations(), getAiEdgeList(), getTemplates()]);
  const fits = await getFits([...posts.map((p) => `blog:${p.slug}`), ...templates.map((t) => `templates:${t.slug}`)]);
  const d: HomeData = { copy, site: siteFrom(copy), photos: photosFrom(copy), posts, automations, aiEdge, templates, fits };
  return (
    <>
      <Banner title1={copy["home.hero.title1"]} title2={copy["home.hero.title2"]} line={copy["home.hero.line"]} quick={lines(copy["buff.quick"]).slice(0, 4)} />
      <BlogSection d={d} />
      <AutomationsSection d={d} />
      <AiSection d={d} />
      <TemplatesSection d={d} />
      <MasterclassSection d={d} />
      <NewsletterAndCall d={d} />
      <AboutSection d={d} />
      <StickerFooter title={copy["home.footer.title"]} text={copy["home.footer.text"]} />
    </>
  );
}
