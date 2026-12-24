import Image from "next/image";
import type { Block } from "@/content/types";
import { TOOLS, type ToolId } from "@/content/tools";
import { rich, slugify } from "@/lib/text";
import { CopyButton } from "@/components/ui/CopyButton";
import { ToolPill } from "@/components/ui/Pills";
import { BeforeAfter } from "./BeforeAfter";

/** Headings in a body, for the contents list. */
export function headingsOf(blocks: Block[]) {
  return blocks.flatMap((b) => (b.type === "h2" || b.type === "h3" ? [{ id: slugify(b.text), text: b.text, level: b.type === "h2" ? 2 : 3 }] : []));
}

/* Design 07: reading column on off-white. Boxes use the brand shapes:
   cards with a 3 to 4px indigo outline and round corners, the quote as a flat
   yellow box, and the "why us / why now" pair as side-by-side cards. */

const caption = "mt-2 text-[0.9rem] font-semibold";

function Media({ src, alt, className = "" }: { src?: string; alt: string; className?: string }) {
  if (src) {
    return <Image src={src} alt={alt} width={1600} height={1000} sizes="(min-width: 768px) 680px, 100vw" className={`h-auto w-full rounded-[22px] border-[3px] border-indigo ${className}`} />;
  }
  // Placeholder until the owner uploads the real image.
  return (
    <div role="img" aria-label={alt} className={`grid aspect-[16/10] place-items-center rounded-[22px] border-[3px] border-indigo bg-lilac p-6 text-center ${className}`}>
      <span className="text-[0.95rem] font-bold">{alt}</span>
    </div>
  );
}

function ToolTile({ id }: { id: ToolId }) {
  const t = TOOLS[id] as { label: string; icon?: string };
  return (
    <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[18px] border-[3px] border-indigo bg-white">
      {t.icon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.icon} alt="" width={30} height={30} className="h-[30px] w-[30px] object-contain" />
      ) : (
        <span className="text-xs font-extrabold">{t.label}</span>
      )}
    </span>
  );
}

function youtubeId(url: string) {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** A table with one row and two or three columns reads as side-by-side cards (design 07, "Why us / Why now"). */
function Compare({ head, row, cap }: { head: string[]; row: string[]; cap?: string }) {
  const tones = ["bg-white", "bg-mint", "bg-paleyellow"];
  return (
    <figure>
      <div className={`grid gap-3 ${head.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {head.map((h, j) => (
          <div key={j} className={`rounded-[22px] border-[3px] border-indigo p-5 ${tones[j] ?? "bg-white"}`}>
            <p className="label">{h}</p>
            <p className="mt-2">{rich(row[j] ?? "")}</p>
          </div>
        ))}
      </div>
      {cap ? <figcaption className={caption}>{cap}</figcaption> : null}
    </figure>
  );
}

function render(b: Block, i: number, page: string) {
  switch (b.type) {
    case "p":
      return <p key={i}>{rich(b.text)}</p>;
    case "h2":
      return (
        <h2 key={i} id={slugify(b.text)}>
          {rich(b.text)}
        </h2>
      );
    case "h3":
      return (
        <h3 key={i} id={slugify(b.text)}>
          {rich(b.text)}
        </h3>
      );
    case "image":
      return (
        <figure key={i}>
          <Media src={b.src} alt={b.alt} />
          {b.caption ? <figcaption className={caption}>{b.caption}</figcaption> : null}
        </figure>
      );
    case "gallery":
      return (
        <div key={i} className="grid gap-3 sm:grid-cols-2">
          {b.items.map((g, j) => (
            <figure key={j} className={b.items.length % 2 === 1 && j === 0 ? "sm:col-span-2" : ""}>
              <Media src={g.src} alt={g.alt} />
              {g.caption ? <figcaption className={caption}>{g.caption}</figcaption> : null}
            </figure>
          ))}
        </div>
      );
    case "beforeAfter":
      return <BeforeAfter key={i} before={b.before} after={b.after} />;
    case "video": {
      const yt = b.url ? youtubeId(b.url) : null;
      return (
        <figure key={i}>
          {yt ? (
            <div className="relative aspect-video overflow-hidden rounded-[22px] border-[3px] border-indigo">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${yt}`}
                title={b.title}
                loading="lazy"
                allow="encrypted-media; picture-in-picture; fullscreen"
                className="absolute inset-0 h-full w-full"
              />
            </div>
          ) : b.url ? (
            <video src={b.url} controls preload="metadata" className="w-full rounded-[22px] border-[3px] border-indigo" aria-label={b.title} />
          ) : (
            <div role="img" aria-label={b.title} className="grid aspect-video place-items-center rounded-[22px] border-[3px] border-indigo bg-blue text-white">
              <span className="flex items-center gap-3 font-bold">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-yellow text-indigo">▶</span>
                {b.title}
              </span>
            </div>
          )}
          {b.caption ? <figcaption className={caption}>{b.caption}</figcaption> : null}
        </figure>
      );
    }
    case "prompt":
      return (
        <div key={i} className="overflow-hidden rounded-[22px] border-[3px] border-indigo bg-white">
          <div className="on-lilac flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-indigo px-5 py-3">
            <span className="flex flex-wrap items-center gap-2">
              <span className="label">Prompt</span>
              {b.tool ? <ToolPill id={b.tool} /> : null}
            </span>
            <CopyButton text={b.prompt} page={page} label="Copy prompt" variant="main" />
          </div>
          <pre className="whitespace-pre-wrap break-words px-5 py-4 font-sans text-[1rem] font-medium leading-relaxed">{b.prompt}</pre>
          {b.output ? (
            <div className="border-t-[3px] border-indigo bg-offwhite px-5 py-4">
              <p className="label mb-2">What came out</p>
              <p className="whitespace-pre-line text-[0.98rem] leading-relaxed">{b.output}</p>
            </div>
          ) : null}
        </div>
      );
    case "flow":
      return (
        <figure key={i} className="rounded-[22px] border-[3px] border-indigo bg-white p-5 sm:p-6">
          <ol className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {b.steps.map((s, j) => (
              <li key={j} className="flex items-center gap-3 sm:flex-1 sm:flex-col sm:text-center">
                <ToolTile id={s.tool} />
                <span className="text-[0.95rem] font-semibold leading-snug">
                  <span className="label block">{TOOLS[s.tool].label}</span>
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
          {b.caption ? <figcaption className="mt-5 rounded-[16px] bg-mint px-4 py-3 text-[0.92rem] font-semibold">{b.caption}</figcaption> : null}
        </figure>
      );
    case "steps":
      return (
        <ol key={i} className="!list-none !pl-0 grid gap-3">
          {b.items.map((s, j) => (
            <li key={j} className="!mt-0 flex gap-4 rounded-[22px] border-[3px] border-indigo bg-white p-4 sm:p-5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-yellow text-[0.95rem] font-extrabold">{j + 1}</span>
              <span>
                <span className="block font-extrabold leading-snug">{s.title}</span>
                <span className="mt-1 block text-[1rem] leading-relaxed">{rich(s.text)}</span>
              </span>
            </li>
          ))}
        </ol>
      );
    case "code":
      return (
        <div key={i} className="overflow-hidden rounded-[22px] bg-indigo text-white">
          <div className="flex items-center justify-between gap-3 border-b border-white/15 px-5 py-2.5">
            <span className="label text-lilac">{b.lang ?? "code"}</span>
            <CopyButton text={b.code} page={page} />
          </div>
          <pre className="overflow-x-auto px-5 py-4 text-[0.88rem] leading-relaxed">
            <code>{b.code}</code>
          </pre>
        </div>
      );
    case "table":
      if (b.rows.length === 1 && b.head.length >= 2 && b.head.length <= 3) return <Compare key={i} head={b.head} row={b.rows[0]} cap={b.caption} />;
      return (
        <figure key={i}>
          <div className="overflow-x-auto rounded-[22px] border-[3px] border-indigo bg-white">
            <table className="w-full min-w-[480px] border-collapse text-left text-[0.98rem]">
              <thead className="bg-lilac">
                <tr>
                  {b.head.map((h, j) => (
                    <th key={j} scope="col" className="border-b-[3px] border-indigo px-4 py-3 font-extrabold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r, j) => (
                  <tr key={j} className="border-b-2 border-indigo/15 last:border-0">
                    {r.map((c, k) => (
                      <td key={k} className="px-4 py-3 align-top">
                        {rich(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {b.caption ? <figcaption className={caption}>{b.caption}</figcaption> : null}
        </figure>
      );
    case "quote":
      // Yellow quote box, no outline (design 07)
      return (
        <blockquote key={i} className="!my-10 rounded-[22px] bg-yellow px-6 py-6 sm:px-7">
          <p className="text-[1.2rem] font-extrabold leading-[1.4] sm:text-[1.3rem]">{rich(b.text)}</p>
          {b.cite ? <cite className="label mt-3 block not-italic">{b.cite}</cite> : null}
        </blockquote>
      );
    case "list": {
      const L = b.ordered ? "ol" : "ul";
      return (
        <L key={i}>
          {b.items.map((it, j) => (
            <li key={j}>{rich(it)}</li>
          ))}
        </L>
      );
    }
    case "callout":
      return (
        <aside key={i} className="rounded-[22px] border-[3px] border-indigo bg-mint p-5">
          {b.title ? <p className="label">{b.title}</p> : null}
          <p className={`${b.title ? "mt-2" : ""} text-[1rem] leading-relaxed`}>{rich(b.text)}</p>
        </aside>
      );
  }
}

/** Renders CMS body blocks in any order inside the reading column. */
export function Blocks({ blocks, page }: { blocks: Block[]; page: string }) {
  return <div className="reading">{blocks.map((b, i) => render(b, i, page))}</div>;
}
