import type { Block, Kind, Post } from "./types";
import { readMinutes } from "@/lib/text";

/*
 * Pure helpers shared by the site and the admin dashboard. No content data lives
 * here, so importing this from a client component does not pull in the starter
 * content (that stays on the server: src/lib/server/content.ts).
 */

/** Plain text of a body, for read time and search. */
export function blocksText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "list":
          return b.items.join(" ");
        case "steps":
          return b.items.map((i) => `${i.title} ${i.text}`).join(" ");
        case "table":
          return [...b.head, ...b.rows.flat()].join(" ");
        case "code":
          return b.code;
        case "prompt":
          return `${b.prompt} ${b.output ?? ""}`;
        case "flow":
          return b.steps.map((s) => s.label).join(" ");
        case "gallery":
          return b.items.map((i) => i.alt).join(" ");
        case "beforeAfter":
          return `${b.before.alt} ${b.after.alt}`;
        case "image":
          return b.caption ?? "";
        case "video":
          return b.title;
        default:
          return b.text;
      }
    })
    .join(" ");
}

export const postMinutes = (p: Pick<Post, "body">) => readMinutes(blocksText(p.body));

export const KIND_PATH: Record<Kind, string> = {
  blog: "/blog",
  automations: "/automations",
  "ai-edge": "/ai-edge",
  templates: "/templates",
};

export type SearchItem = { kind: Kind; label: string; title: string; sub: string; href: string; keywords: string };
