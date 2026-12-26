import type { MetadataRoute } from "next";
import { site } from "@/content/site";
import { STICKER_PACKS } from "@/content/stickers";
import { getAiEdgeList, getAutomations, getPosts, getTemplates } from "@/lib/server/content";
import { getEbooks, getMasterclasses } from "@/lib/server/events";
import { HOST_GUIDES } from "@/content/host";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, automations, aiEdge, templates, classes, ebooks] = await Promise.all([getPosts(), getAutomations(), getAiEdgeList(), getTemplates(), getMasterclasses(), getEbooks()]);
  const u = (p: string) => `${site.url}${p}`;
  const pages = ["", "/blog", "/automations", "/ai-in-marketing", "/templates", "/masterclasses", "/stickers", "/newsletter", "/book-a-call", "/start-here", "/masterclasses/host", "/masterclasses/ebooks", "/about", "/privacy", "/terms", "/refunds", "/cookies"];
  return [
    ...pages.map((p) => ({ url: u(p || "/"), changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...posts.map((p) => ({ url: u(`/blog/${p.slug}`), lastModified: p.date, priority: 0.8 })),
    ...automations.map((a) => ({ url: u(`/automations/${a.slug}`), lastModified: a.date, priority: 0.8 })),
    ...aiEdge.map((a) => ({ url: u(`/ai-in-marketing/${a.slug}`), lastModified: a.date, priority: 0.8 })),
    ...templates.map((t) => ({ url: u(`/templates/${t.slug}`), priority: 0.8 })),
    ...STICKER_PACKS.map((p) => ({ url: u(`/stickers/${p.slug}`), priority: 0.6 })),
    ...classes.filter((m) => !m.cancelled).map((m) => ({ url: u(`/masterclasses/${m.slug}`), priority: 0.8 })),
    ...ebooks.map((e) => ({ url: u(`/masterclasses/ebooks/${e.slug}`), priority: 0.7 })),
    ...HOST_GUIDES.map((g) => ({ url: u(`/masterclasses/host/${g.slug}`), priority: 0.5 })),
  ];
}
