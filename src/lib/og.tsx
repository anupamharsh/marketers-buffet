import { ImageResponse } from "next/og";

/** Brand share image (1200x630): flat indigo, two-tone headline lower-left, the mark top-left. */

async function manrope(weight: 500 | 700) {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Manrope:wght@${weight}`, { headers: { "user-agent": "Mozilla/5.0 (X11; U; Linux) AppleWebKit/533 Version/5 Safari/533" } })).text();
    const url = css.match(/src: url\((https:[^)]+)\)/)?.[1];
    if (!url) return null;
    return await (await fetch(url)).arrayBuffer();
  } catch {
    return null; // falls back to the default sans font; the image still renders
  }
}

const MARK = (
  <svg viewBox="40 80 320 290" width="52" height="47" fill="#F4F4F2">
    <path fillRule="evenodd" d="M180 118 A20 20 0 1 0 220 118 A20 20 0 1 0 180 118 Z M189 118 H211 V148 H189 Z" />
    <path fillRule="evenodd" d="M70 268 A130 130 0 0 1 330 268 Z M138 224 A15 15 0 1 0 168 224 A15 15 0 1 0 138 224 Z M185 224 A15 15 0 1 0 215 224 A15 15 0 1 0 185 224 Z M232 224 A15 15 0 1 0 262 224 A15 15 0 1 0 232 224 Z" />
    <path d="M68 256 H332 A22 22 0 0 1 332 300 H68 A22 22 0 0 1 68 256 Z" />
    <path d="M96 292 H160 L84 350 C73 358 61 352 65 339 Z" />
  </svg>
);

export async function ogImage({ kicker, title, line }: { kicker: string; title: string; line?: string }) {
  const [medium, bold] = await Promise.all([manrope(500), manrope(700)]);
  const fonts = [
    ...(medium ? [{ name: "Manrope", data: medium, weight: 500 as const }] : []),
    ...(bold ? [{ name: "Manrope", data: bold, weight: 700 as const }] : []),
  ];
  // Two-tone: the first sentence in off-white, the rest in lilac.
  const m = /[.?!:]["\u201D']?\s/.exec(title);
  const end = m ? m.index + m[0].length : 0;
  const a = m && end > 8 ? title.slice(0, end).trim() : title;
  const b = m && end > 8 ? title.slice(end).trim() : "";
  const size = title.length > 70 ? 56 : title.length > 40 ? 68 : 84;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#1A0B4B", color: "#F4F4F2", padding: "64px 72px", fontFamily: "Manrope" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 700 }}>
            {MARK}
            Marketers Buffet
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#D9C8FF", fontWeight: 500 }}>{kicker}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", flexWrap: "wrap", fontSize: size, lineHeight: 1.05, letterSpacing: -2, fontWeight: 700 }}>
            <span>{a}</span>
            {b ? <span style={{ color: "#D9C8FF", marginLeft: 18 }}>{b}</span> : null}
          </div>
          {line ? <div style={{ display: "flex", marginTop: 28, fontSize: 28, color: "rgba(244,244,242,0.7)", fontWeight: 500 }}>{line}</div> : null}
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts },
  );
}
