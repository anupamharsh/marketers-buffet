import { About, AiEdgeSection, Automations, Behind, BookCall, Hero, LatestRead, NewsletterSection, TemplatesSection, type HomeData } from "@/components/home/Sections";
import { getAiEdgeList, getAutomations, getCopy, getPosts, getTemplates, photosFrom, siteFrom } from "@/lib/server/content";

// Rebuilt at least every 5 minutes, and straight away when something is saved in the admin dashboard.
export const revalidate = 300;

/* Homepage, in the order of the design. Sections alternate indigo and off-white. */
export default async function Home() {
  const [copy, posts, automations, aiEdge, templates] = await Promise.all([getCopy(), getPosts(), getAutomations(), getAiEdgeList(), getTemplates()]);
  const d: HomeData = { copy, site: siteFrom(copy), photos: photosFrom(copy), posts, automations, aiEdge, templates };
  return (
    <>
      <Hero d={d} />
      <About d={d} />
      <LatestRead d={d} />
      <Automations d={d} />
      <AiEdgeSection d={d} />
      <TemplatesSection d={d} />
      <NewsletterSection d={d} />
      <BookCall d={d} />
      <Behind d={d} />
    </>
  );
}
