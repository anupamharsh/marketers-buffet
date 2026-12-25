import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { CHARACTER_DATA } from "@/content/character-data";
import type { CharacterId } from "@/components/brand/Character";

/**
 * Brand share image (1200x630), handoff look: one flat section colour, the logo
 * top-left, a big Manrope 800 headline, and the 5px indigo line along the bottom.
 */
export type OgTone = "yellow" | "lilac" | "mint" | "blue" | "pink";
const BG: Record<OgTone, string> = { yellow: "#FFC72C", lilac: "#D9C8FF", mint: "#9FE8C0", blue: "#2B4BEA", pink: "#FF9AD5" };

/**
 * Manrope for the share images, fetched while building. Google Fonts first, then the
 * Fontsource copy on jsDelivr, two tries each, because one failed download would
 * otherwise stop the whole build ("No fonts are loaded").
 */
async function manrope(weight: 600 | 800): Promise<ArrayBuffer | null> {
  const get = async (url: string, init?: RequestInit) => {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    return r;
  };
  const sources = [
    async () => {
      const css = await (await get(`https://fonts.googleapis.com/css2?family=Manrope:wght@${weight}`, { headers: { "user-agent": "Mozilla/5.0 (X11; U; Linux) AppleWebKit/533 Version/5 Safari/533" } })).text();
      const url = css.match(/src: url\((https:[^)]+)\)/)?.[1];
      if (!url) throw new Error("no font url");
      return (await get(url)).arrayBuffer();
    },
    async () => (await get(`https://cdn.jsdelivr.net/fontsource/fonts/manrope@latest/latin-${weight}-normal.woff`)).arrayBuffer(),
  ];
  for (const source of sources) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await source();
      } catch {}
    }
  }
  return null;
}

/** The logo icon (public/logo/icon-light.svg and icon-dark.svg), inlined so it works in any runtime. */
function icon(dark: boolean) {
  const [hood, base] = dark ? ["#FFC72C", "#FFFFFF"] : ["#2B4BEA", "#FFC72C"];
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 38 376 328" width="376" height="328"><ellipse cx="200" cy="76" rx="24" ry="24" fill="#FF6A3D" stroke="#1A0B4B" stroke-width="15"/><path d="M 56,250 L 56,244 A 144,150 0 0 1 344,244 L 344,250 Z" fill="${hood}" stroke="#1A0B4B" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/><path d="M 47,246 L 353,246 A 26,26 0 0 1 353,298 L 170,298 C 152,298 146,304 138,314 C 126,330 108,346 86,356 C 74,361 66,352 70,341 C 75,328 78,320 78,310 C 78,302 73,298 64,298 L 47,298 A 26,26 0 0 1 47,246 Z" fill="${base}" stroke="#1A0B4B" stroke-width="15" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="154" cy="184" rx="34" ry="40" fill="#FFFFFF" stroke="#1A0B4B" stroke-width="11.25"/><ellipse cx="163" cy="187" rx="17" ry="21.25" fill="#1A0B4B"/><ellipse cx="168.5" cy="178" rx="5.2" ry="5.2" fill="#FFFFFF"/><ellipse cx="246" cy="184" rx="34" ry="40" fill="#FFFFFF" stroke="#1A0B4B" stroke-width="11.25"/><ellipse cx="255" cy="187" rx="17" ry="21.25" fill="#1A0B4B"/><ellipse cx="260.5" cy="178" rx="5.2" ry="5.2" fill="#FFFFFF"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(s).toString("base64")}`;
}

type Pos = { centreX: number; eyesY: number; mouthY: number; eyesWidth: number; mouthWidth: number; extraWidth: number; default: { eyes: string; mouth: string; extra: string } };

/**
 * The section's character with its resting face, as one self-contained SVG (the body and
 * face pieces embedded), for the made-up share picture. Null if the files can't be read.
 */
async function characterSvg(id: CharacterId) {
  try {
    const dir = path.join(process.cwd(), "public", "characters");
    const b64 = async (file: string) => Buffer.from(await readFile(path.join(dir, file))).toString("base64");
    const box = (CHARACTER_DATA.bodies as unknown as Record<string, number[]>)[id];
    const p = (CHARACTER_DATA.positions as unknown as Record<string, Pos>)[id];
    const faces = CHARACTER_DATA.faces as unknown as Record<string, number[]>;
    if (!box || !p) return null;
    const [bx, by, bw, bh] = box;
    const part = async (file: string, cx: number, cy: number, width: number) => {
      const f = faces[file];
      if (!f) return "";
      const w = (width / 100) * bw;
      const h = w * (f[3] / f[2]);
      return `<image href="data:image/svg+xml;base64,${await b64(`faces/${file}.svg`)}" x="${bx + (cx / 100) * bw - w / 2}" y="${by + (cy / 100) * bh - h / 2}" width="${w}" height="${h}"/>`;
    };
    const f = p.default;
    const pieces = await Promise.all([
      f.eyes ? part(`eyes-${f.eyes}`, p.centreX, p.eyesY, p.eyesWidth) : "",
      f.mouth ? part(`mouth-${f.mouth}`, p.centreX, p.mouthY, p.mouthWidth) : "",
      f.extra ? part(`extra-${f.extra}`, p.centreX, p.eyesY, p.extraWidth) : "",
    ]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" width="${bw}" height="${bh}"><image href="data:image/svg+xml;base64,${await b64(`${id}.svg`)}" x="${bx}" y="${by}" width="${bw}" height="${bh}"/>${pieces.join("")}</svg>`;
    return { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, ratio: bw / bh };
  } catch {
    return null;
  }
}

/**
 * The share picture for an item: the one chosen in the editor (1200 × 630) when there is
 * one, otherwise one made from the title and the section's character.
 */
export async function shareImage(opts: { share?: { src: string }; kicker: string; title: string; line?: string; tone?: OgTone; character?: CharacterId }) {
  if (opts.share?.src && /^https:\/\//.test(opts.share.src)) {
    try {
      const r = await fetch(opts.share.src, { signal: AbortSignal.timeout(8000) });
      const type = r.headers.get("content-type") || "";
      if (r.ok && /^image\/(png|jpeg|webp)/.test(type)) return new Response(await r.arrayBuffer(), { headers: { "content-type": type, "cache-control": "public, max-age=300, s-maxage=3600" } });
    } catch {}
  }
  return ogImage(opts);
}

export async function ogImage({ kicker, title, line, tone = "yellow", character }: { kicker: string; title: string; line?: string; tone?: OgTone; character?: CharacterId }) {
  const art = character ? await characterSvg(character) : null;
  const [semi, heavy] = await Promise.all([manrope(600), manrope(800)]);
  const fonts = [
    ...(semi ? [{ name: "Manrope", data: semi, weight: 600 as const }] : []),
    ...(heavy ? [{ name: "Manrope", data: heavy, weight: 800 as const }] : []),
  ];
  const dark = tone === "blue";
  const ink = dark ? "#FFFFFF" : "#1A0B4B";
  const size = title.length > 70 ? 60 : title.length > 40 ? 72 : 88;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: BG[tone], color: ink, padding: "60px 72px 70px", fontFamily: "Manrope", borderBottom: "10px solid #1A0B4B" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 800, letterSpacing: -0.5 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={icon(dark)} width={69} height={60} alt="" />
            Marketers Buffet
          </div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 800 }}>{kicker}</div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: art ? 800 : 1020 }}>
            <div style={{ display: "flex", fontSize: art ? Math.min(size, 72) : size, lineHeight: 1.05, letterSpacing: -2.5, fontWeight: 800 }}>{title}</div>
            {line ? <div style={{ display: "flex", marginTop: 26, fontSize: 28, fontWeight: 600, maxWidth: 760 }}>{line}</div> : null}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {art ? <img src={art.src} width={Math.round(300 * art.ratio)} height={300} alt="" /> : null}
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts },
  );
}
