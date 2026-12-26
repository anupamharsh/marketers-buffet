/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Block } from "@/content/types";
import { docHeadings, idMaker, nodeText, type Doc as DocT, type DocNode } from "@/content/doc";
import { TOOLS, type ToolId } from "@/content/tools";
import { CopyButton } from "@/components/ui/CopyButton";
import { ToolPill } from "@/components/ui/Pills";
import { Icon } from "@/components/ui/Icon";
import { BeforeAfter } from "./BeforeAfter";
import { Blocks, headingsOf, renderBlock } from "./Blocks";
import { StickerFig } from "./StickerFig";
import type { StickerMap, StickerNodeAttrs } from "@/content/sticker-lib";
import { isArranged, placeAll } from "@/content/arrange";

/*
 * Renders page text from the writing editor (round 2). Only the node types the server
 * keeps (src/lib/server/doc-clean.ts) are drawn; anything else is skipped. Same look as
 * the older body blocks: prompt and code boxes with Copy, yellow quote, mint tip.
 */

/** `quiet`: drawn in the editor, so stickers count no views. */
export type Ctx = { page: string; id: (text: string) => string; stickers: StickerMap; today: string; quiet?: boolean };
export const docCtx = (page: string, stickers: StickerMap = {}, today = "", quiet = false): Ctx => ({ page, id: idMaker(), stickers, today, quiet });
type A = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const caption = "mt-2 text-[0.9rem] font-semibold";

/** Storage pictures go through next/image (smaller copies for phones); SVGs and others as they are. */
export function Picture({ src, alt, w, h, className = "", sizes = "(min-width: 768px) 680px, 100vw" }: { src: string; alt: string; w?: number; h?: number; className?: string; sizes?: string }) {
  const optimise = /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src) && !/\.svg($|\?)/i.test(src);
  if (optimise) return <Image src={src} alt={alt} width={w || 1600} height={h || 1000} sizes={sizes} className={`h-auto w-full ${className}`} />;
  return <img src={src} alt={alt} width={w || undefined} height={h || undefined} loading="lazy" className={`h-auto w-full ${className}`} />;
}

function Missing({ alt }: { alt: string }) {
  return (
    <div role="img" aria-label={alt || "Picture"} className="grid aspect-[16/10] place-items-center rounded-[20px] bg-lilac p-6 text-center">
      <span className="text-[0.95rem] font-bold">{alt || "Picture"}</span>
    </div>
  );
}

function youtubeId(url: string) {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

function text(n: DocNode, key: number): ReactNode {
  let out: ReactNode = n.text ?? "";
  for (const m of n.marks ?? []) {
    switch (m.type) {
      case "bold":
        out = <strong>{out}</strong>;
        break;
      case "italic":
        out = <em>{out}</em>;
        break;
      case "underline":
        out = <u>{out}</u>;
        break;
      case "strike":
        out = <s>{out}</s>;
        break;
      case "highlight":
        out = <mark>{out}</mark>;
        break;
      case "code":
        out = <code className="rounded-md bg-ink/[0.06] px-1.5 py-0.5 text-[0.9em]">{out}</code>;
        break;
    }
  }
  const link = n.marks?.find((m) => m.type === "link")?.attrs?.href;
  if (link) {
    const external = /^https?:/.test(link);
    out = (
      <a href={link} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {out}
      </a>
    );
  }
  return <span key={key}>{out}</span>;
}

const inline = (n: DocNode) => (n.content ?? []).map((c, i) => (c.type === "hardBreak" ? <br key={i} /> : c.type === "text" ? text(c, i) : null));
const alignOf = (n: DocNode): CSSProperties | undefined => (n.attrs?.textAlign ? { textAlign: n.attrs.textAlign as CSSProperties["textAlign"] } : undefined);
const empty = (n: DocNode) => !(n.content ?? []).some((c) => (c.type === "text" && c.text?.trim()) || c.type === "hardBreak");

function kids(n: DocNode, c: Ctx) {
  return (n.content ?? []).map((k, i) => node(k, i, c));
}

const CALLOUT = {
  tip: { bg: "bg-mint", label: "Tip" },
  warning: { bg: "bg-pink", label: "Watch out" },
  example: { bg: "bg-lilac", label: "Example" },
} as const;

/** One row of header cells and one row of cells, 2 or 3 columns: the side-by-side cards. */
function compare(n: DocNode) {
  const rows = n.content ?? [];
  if (rows.length !== 2) return null;
  const [head, body] = rows;
  const hc = head.content ?? [];
  const bc = body.content ?? [];
  if (hc.length < 2 || hc.length > 3 || bc.length !== hc.length || !hc.every((x) => x.type === "tableHeader")) return null;
  return { head: hc, body: bc };
}

export function node(n: DocNode, key: number, c: Ctx): ReactNode {
  const a = (n.attrs ?? {}) as A;
  switch (n.type) {
    case "paragraph":
      return empty(n) ? null : (
        <p key={key} style={alignOf(n)}>
          {inline(n)}
        </p>
      );
    case "heading": {
      const t = nodeText(n).trim();
      if (!t) return null;
      const level = Number(a.level) || 2;
      const H = (level === 3 ? "h3" : level === 4 ? "h4" : "h2") as "h2";
      return (
        <H key={key} id={c.id(t)} style={alignOf(n)}>
          {inline(n)}
        </H>
      );
    }
    case "bulletList":
      return <ul key={key}>{kids(n, c)}</ul>;
    case "orderedList":
      return (
        <ol key={key} start={Number(a.start) > 1 ? Number(a.start) : undefined}>
          {kids(n, c)}
        </ol>
      );
    case "listItem":
      return <li key={key}>{(n.content ?? []).map((k, i) => (k.type === "paragraph" && (n.content?.length ?? 0) === 1 ? <span key={i}>{inline(k)}</span> : node(k, i, c)))}</li>;
    case "taskList":
      return (
        <ul key={key} className="tasks grid gap-2">
          {kids(n, c)}
        </ul>
      );
    case "taskItem":
      return (
        <li key={key} className="!mt-0 flex gap-3">
          <span aria-hidden className={`mt-[0.3em] grid h-5 w-5 shrink-0 place-items-center rounded-[6px] border-2 border-indigo ${a.checked ? "bg-indigo text-white" : "bg-white"}`}>
            {a.checked ? <Icon name="check" size={13} /> : null}
          </span>
          <span className="sr-only">{a.checked ? "Done: " : "To do: "}</span>
          <div className="min-w-0 flex-1">{(n.content ?? []).map((k, i) => (k.type === "paragraph" ? <span key={i} className={a.checked ? "line-through opacity-70" : ""}>{inline(k)}</span> : node(k, i, c)))}</div>
        </li>
      );
    case "blockquote": {
      const parts = n.content ?? [];
      const last = parts[parts.length - 1];
      const cite = parts.length > 1 && last?.type === "paragraph" && /^[—–-]\s/.test(nodeText(last)) ? nodeText(last).replace(/^[—–-]\s*/, "") : null;
      return (
        <blockquote key={key} className="box !my-10 rounded-[20px] bg-yellow px-6 py-6 sm:px-7">
          <div className="box text-[1.2rem] font-extrabold leading-[1.4] sm:text-[1.3rem]">{(cite ? parts.slice(0, -1) : parts).map((k, i) => node(k, i, c))}</div>
          {cite ? <cite className="label mt-3 block not-italic">{cite}</cite> : null}
        </blockquote>
      );
    }
    case "codeBlock": {
      const code = nodeText(n);
      return (
        <div key={key} className="overflow-hidden rounded-[20px] bg-indigo text-white">
          <div className="flex items-center justify-between gap-3 border-b border-white/15 px-5 py-2.5">
            <span className="label text-lilac">{s(a.language) || "code"}</span>
            <CopyButton text={code} page={c.page} />
          </div>
          <pre className="overflow-x-auto px-5 py-4 text-[0.88rem] leading-relaxed">
            <code>{code}</code>
          </pre>
        </div>
      );
    }
    case "prompt": {
      // Only the prompt itself (nodeText also adds the output, for search).
      const prompt = (n.content ?? []).map(nodeText).join("");
      const tool = s(a.tool) in TOOLS ? (s(a.tool) as ToolId) : null;
      return (
        <div key={key} className="overflow-hidden rounded-[20px] border border-indigo/14 bg-white">
          <div className="on-lilac flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <span className="flex flex-wrap items-center gap-2">
              <span className="label">Prompt</span>
              {tool ? <ToolPill id={tool} /> : null}
            </span>
            <CopyButton text={prompt} page={c.page} label="Copy prompt" variant="main" />
          </div>
          <pre className="whitespace-pre-wrap break-words px-5 py-4 font-sans text-[1rem] font-medium leading-relaxed">{prompt}</pre>
          {s(a.output) ? (
            <div className="border-t border-indigo/14 bg-offwhite px-5 py-4">
              <p className="label mb-2">What came out</p>
              <p className="whitespace-pre-line text-[0.98rem] leading-relaxed">{s(a.output)}</p>
            </div>
          ) : null}
        </div>
      );
    }
    case "callout": {
      const v = CALLOUT[(s(a.variant) as keyof typeof CALLOUT) || "tip"] ?? CALLOUT.tip;
      return (
        <aside key={key} className={`box rounded-[20px] ${v.bg} p-5 text-[1rem] leading-relaxed`}>
          <p className="label">{s(a.title) || v.label}</p>
          {kids(n, c)}
        </aside>
      );
    }
    case "takeaways":
      return (
        <aside key={key} className="box rounded-[20px] border border-indigo/14 bg-white p-5 text-[1rem] leading-relaxed sm:p-6">
          <p className="label">Key takeaways</p>
          {kids(n, c)}
        </aside>
      );
    case "horizontalRule":
      return <hr key={key} />;
    case "image": {
      const src = s(a.src);
      const size = s(a.size);
      const width = size === "small" ? "mx-auto max-w-[340px]" : size === "medium" ? "mx-auto max-w-[520px]" : "";
      return (
        <figure key={key} className={width}>
          {src ? <Picture src={src} alt={s(a.alt)} w={Number(a.w) || undefined} h={Number(a.h) || undefined} className="rounded-[20px]" /> : <Missing alt={s(a.alt)} />}
          {s(a.caption) ? <figcaption className={caption}>{s(a.caption)}</figcaption> : null}
        </figure>
      );
    }
    case "beforeAfter": {
      const side = (v: unknown) => {
        const o = (v ?? {}) as A;
        return { src: s(o.src) || undefined, alt: s(o.alt) || "Picture", label: s(o.label) || undefined };
      };
      return <BeforeAfter key={key} before={side(a.before)} after={side(a.after)} />;
    }
    case "video": {
      const url = s(a.url);
      const yt = url ? youtubeId(url) : null;
      const title = s(a.title) || "Video";
      return (
        <figure key={key}>
          {yt ? (
            <div className="relative aspect-video overflow-hidden rounded-[20px]">
              <iframe src={`https://www.youtube-nocookie.com/embed/${yt}`} title={title} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" className="absolute inset-0 h-full w-full" />
            </div>
          ) : url ? (
            <video src={url} controls preload="metadata" className="w-full rounded-[20px]" aria-label={title} />
          ) : (
            <div role="img" aria-label={title} className="grid aspect-video place-items-center rounded-[20px] bg-blue text-white">
              <span className="flex items-center gap-3 font-bold">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-yellow text-indigo">▶</span>
                {title}
              </span>
            </div>
          )}
          {s(a.caption) ? <figcaption className={caption}>{s(a.caption)}</figcaption> : null}
        </figure>
      );
    }
    case "button": {
      const href = s(a.href);
      if (!href) return null;
      const cls = `btn ${s(a.variant) === "second" ? "btn-second" : "btn-main"}`;
      return (
        <p key={key}>
          {/^https?:/.test(href) ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
              {s(a.label)}
            </a>
          ) : (
            <Link href={href} className={cls}>
              {s(a.label)}
            </Link>
          )}
        </p>
      );
    }
    case "download": {
      const href = s(a.href);
      if (!href) return null;
      return (
        <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="!flex items-center gap-4 rounded-[20px] border border-indigo/14 bg-white p-4 !text-indigo !no-underline transition-transform duration-150 hover:-translate-y-0.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-yellow">
            <Icon name="download" size={20} />
          </span>
          <span className="min-w-0">
            <span className="block font-extrabold leading-snug">{s(a.label)}</span>
            {s(a.note) ? <span className="block text-[0.9rem] font-semibold">{s(a.note)}</span> : null}
          </span>
        </a>
      );
    }
    case "columns":
      return (
        <div key={key} className={`grid gap-6 ${(n.content?.length ?? 2) === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {kids(n, c)}
        </div>
      );
    case "column":
      return (
        <div key={key} className="box min-w-0">
          {kids(n, c)}
        </div>
      );
    case "details": {
      const summary = n.content?.find((k) => k.type === "detailsSummary");
      const body = n.content?.find((k) => k.type === "detailsContent");
      return (
        <details key={key} open={a.open === true} className="rounded-[20px] border border-indigo/14 bg-white px-5 py-4">
          <summary>{summary ? inline(summary) : "More"}</summary>
          <div className="box">{body ? kids(body, c) : null}</div>
        </details>
      );
    }
    case "table": {
      const cmp = compare(n);
      const cap = s(a.caption);
      if (cmp) {
        const tones = ["bg-white", "bg-mint", "bg-paleyellow"];
        return (
          <figure key={key}>
            <div className={`grid gap-3 ${cmp.head.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {cmp.head.map((h, j) => (
                <div key={j} className={`rounded-[20px] border border-indigo/14 p-5 ${tones[j] ?? "bg-white"}`}>
                  <p className="label">{nodeText(h)}</p>
                  <div className="box mt-2">{kids(cmp.body[j], c)}</div>
                </div>
              ))}
            </div>
            {cap ? <figcaption className={caption}>{cap}</figcaption> : null}
          </figure>
        );
      }
      const rows = n.content ?? [];
      const headed = rows[0]?.content?.every((x) => x.type === "tableHeader");
      const cell = (x: DocNode, j: number, head: boolean) => {
        const Tag = head ? "th" : "td";
        return (
          <Tag key={j} scope={head ? "col" : undefined} colSpan={Number(x.attrs?.colspan) > 1 ? Number(x.attrs?.colspan) : undefined} rowSpan={Number(x.attrs?.rowspan) > 1 ? Number(x.attrs?.rowspan) : undefined} className={`px-4 py-3 align-top ${head ? "font-extrabold" : ""}`}>
            {(x.content ?? []).map((k, i) => (k.type === "paragraph" ? <p key={i}>{inline(k)}</p> : node(k, i, c)))}
          </Tag>
        );
      };
      return (
        <figure key={key}>
          <div className="overflow-x-auto rounded-[20px] border border-indigo/14 bg-white">
            <table className="w-full min-w-[480px] border-collapse text-left text-[0.98rem]">
              {headed ? (
                <thead className="bg-lilac">
                  <tr>{rows[0].content!.map((x, j) => cell(x, j, true))}</tr>
                </thead>
              ) : null}
              <tbody>
                {(headed ? rows.slice(1) : rows).map((r, j) => (
                  <tr key={j} className="border-b border-indigo/10 last:border-0">
                    {(r.content ?? []).map((x, k) => cell(x, k, x.type === "tableHeader"))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cap ? <figcaption className={caption}>{cap}</figcaption> : null}
        </figure>
      );
    }
    case "sticker": {
      const at = a as unknown as StickerNodeAttrs;
      const rec = c.stickers[at.sticker];
      if (!rec || (at.from && c.today && at.from > c.today) || (at.until && c.today && at.until < c.today)) return null;
      return <StickerFig key={key} a={at} s={rec} quiet={c.quiet} />;
    }
    case "textbox":
      return (
        <div key={key} className="box">
          {kids(n, c)}
        </div>
      );
    case "spacer":
      return <div key={key} aria-hidden style={{ height: Number(a.h) || 40 }} />;
    case "legacy":
      return a.block ? renderBlock(a.block as Block, key, c.page) : null;
    default:
      return null;
  }
}

/** The page text in the 680px reading column. `page` is the analytics id for Copy buttons. */
export function Doc({ doc, page, stickers = {}, today = "" }: { doc: DocT; page: string; stickers?: StickerMap; today?: string }) {
  const c: Ctx = { page, id: idMaker(), stickers, today };
  if (isArranged(doc)) return <Arranged doc={doc} c={c} />;
  // A sticker beside the text or on a box's corner is attached to the block before it,
  // so it moves with its paragraph when text is added above.
  const out: ReactNode[] = [];
  doc.content.forEach((n, i) => {
    const el = node(n, i, c);
    const side = n.type === "sticker" ? String(n.attrs?.side ?? "right") : "";
    if (el && (side === "right" || side === "left" || side === "corner") && out.length) {
      const prev = out.pop();
      out.push(
        <div key={`a${i}`} className="stk-anchor">
          {prev}
          {el}
        </div>,
      );
    } else if (el) out.push(el);
  });
  return <div className="reading">{out}</div>;
}

/**
 * A text arranged freely: a 12-column grid on computers, one column on phones (in the
 * text's order, which is also what Google and screen readers read).
 */
function Arranged({ doc, c }: { doc: DocT; c: Ctx }) {
  const placed = placeAll(doc);
  return (
    <div className="arr-wrap">
      <div className="reading arr">
        {doc.content.map((n, i) => {
          const el = node(n, i, c);
          if (!el) return null;
          const p = placed[i];
          return (
            <div key={i} className={p.className} style={p.style as CSSProperties}>
              {el}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** An item's page text: the writing editor's, or the older blocks. */
export function Body({ item, page }: { item: { doc?: DocT; body?: Block[] }; page: string }) {
  if (item.doc) return <Doc doc={item.doc} page={page} />;
  return <Blocks blocks={item.body ?? []} page={page} />;
}

/** Headings for the contents list, for either kind of page text. */
export function bodyHeadings(item: { doc?: DocT; body?: Block[] }) {
  return item.doc ? docHeadings(item.doc) : headingsOf(item.body ?? []);
}
