import "server-only";
import type { Metadata } from "next";
import type { AiEdge, Automation, Kind, Post, Template } from "@/content/types";
import { KIND_PATH } from "@/content";
import { plain } from "@/lib/text";

type Any = Post | Automation | AiEdge | Template;

/** Name, one line and date of any item. */
export function itemBasics(kind: Kind, x: Any) {
  switch (kind) {
    case "blog":
      return { title: plain((x as Post).title), line: (x as Post).hook, date: (x as Post).date };
    case "automations":
      return { title: (x as Automation).name, line: (x as Automation).what, date: (x as Automation).date };
    case "ai-edge":
      return { title: (x as AiEdge).title, line: (x as AiEdge).line, date: (x as AiEdge).date };
    case "templates":
      return { title: (x as Template).name, line: (x as Template).what, date: undefined };
  }
}

/**
 * Page title and description for Google and share previews. The editor's "Google title"
 * and "Google description" win; otherwise the item's name and one line. The share
 * picture itself comes from the item's opengraph-image route (src/lib/og.tsx).
 */
export function itemMetadata(kind: Kind, x: Any, extra: { authors?: string[] } = {}): Metadata {
  const b = itemBasics(kind, x);
  const title = x.seoTitle || b.title;
  const description = x.seoDescription || b.line;
  return {
    title,
    description,
    alternates: { canonical: `${KIND_PATH[kind]}/${x.slug}` },
    openGraph: kind === "templates" ? { title, description } : { type: "article", title, description, publishedTime: b.date, ...(extra.authors ? { authors: extra.authors } : {}) },
  };
}
