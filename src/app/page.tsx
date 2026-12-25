import { Banner } from "@/components/home/Banner";
import { AboutSection, AiSection, AutomationsSection, BlogSection, CallSection, MasterclassSection, NewsletterSection, TemplatesSection, type HomeData } from "@/components/home/Sections";
import { StickerFooter } from "@/components/stickers/StickerFooter";
import { getAiEdgeList, getAutomations, getCopy, getPosts, getTemplates, lines, photosFrom, siteFrom } from "@/lib/server/content";

// Rebuilt at least every 5 minutes, and straight away when something is saved in the admin dashboard.
export const revalidate = 300;

/* Homepage, round 2 order: Banner, Blog, Automations, AI in Marketing, Templates,
   Masterclasses, Newsletter, Book a Call, About, Stickers, then the footer. */
export default async function Home() {
  const [copy, posts, automations, aiEdge, templates] = await Promise.all([getCopy(), getPosts(), getAutomations(), getAiEdgeList(), getTemplates()]);
  const d: HomeData = { copy, site: siteFrom(copy), photos: photosFrom(copy), posts, automations, aiEdge, templates };
  return (
    <>
      <Banner title={copy["home.hero.title"]} line={copy["home.hero.line"]} quick={lines(copy["buff.quick"]).slice(0, 4)} />
      <BlogSection d={d} />
      <AutomationsSection d={d} />
      <AiSection d={d} />
      <TemplatesSection d={d} />
      <MasterclassSection d={d} />
      <NewsletterSection d={d} />
      <CallSection d={d} />
      <AboutSection d={d} />
      <StickerFooter title={copy["home.footer.title"]} text={copy["home.footer.text"]} />
    </>
  );
}
