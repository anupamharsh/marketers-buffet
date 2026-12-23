import { About, AiEdgeSection, Automations, Behind, BookCall, Hero, LatestRead, NewsletterSection, TemplatesSection } from "@/components/home/Sections";

/* Homepage, in the order of the design. Sections alternate light and dark. */
export default function Home() {
  return (
    <>
      <Hero />
      <About />
      <LatestRead />
      <Automations />
      <AiEdgeSection />
      <TemplatesSection />
      <NewsletterSection />
      <BookCall />
      <Behind />
    </>
  );
}
