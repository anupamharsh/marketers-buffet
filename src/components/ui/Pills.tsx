import type { ReactNode } from "react";
import { TOOLS, type ToolId } from "@/content/tools";
import type { Format } from "@/content/types";

/** Tool pill with the brand logo from the asset pack. White, no outline. */
export function ToolPill({ id }: { id: ToolId }) {
  const t = TOOLS[id] as { label: string; icon?: string };
  return (
    <span className="pill pill-sm">
      {t.icon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.icon} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
      ) : null}
      {t.label}
    </span>
  );
}

export function FormatPill({ f }: { f: Format }) {
  if (f === "Notion") return <ToolPill id="notion" />;
  if (f === "Canva") return <ToolPill id="canva" />;
  return <span className="pill pill-sm">{f}</span>;
}

/** Plain label pill (category, tag). "dark" is the indigo version for light backgrounds. */
export function TagPill({ children, tone = "white" }: { children: ReactNode; tone?: "white" | "dark" }) {
  return <span className={`pill pill-sm ${tone === "dark" ? "!bg-indigo !text-white" : ""}`}>{children}</span>;
}
