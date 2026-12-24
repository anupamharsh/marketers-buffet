"use client";
import { useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { Icon } from "@/components/ui/Icon";

/**
 * Share and save row at the end of the article (functional spec: share
 * buttons and save button on every detail page). White pills, no outline.
 */
export function ShareBar({ title, path, save }: { title: string; path: string; save?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const url = () => (typeof window !== "undefined" ? window.location.origin : "") + path;
  const open = (platform: string, href: string) => {
    track({ event: "share", platform });
    window.open(href, "_blank", "noopener,noreferrer,width=640,height=640");
  };
  const round = "grid size-11 place-items-center rounded-full bg-white shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)] transition-[filter] hover:brightness-95";
  const logo = (src: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={18} height={18} className="h-[18px] w-[18px]" />
  );
  return (
    <div role="group" aria-label="Share this page" className="mt-14 flex flex-wrap items-center gap-2 border-t-[3px] border-indigo pt-6">
      <span className="label mr-2">Share it</span>
      <button
        type="button"
        className="pill shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url());
            setCopied(true);
            track({ event: "share", platform: "copy" });
            window.setTimeout(() => setCopied(false), 1800);
          } catch {}
        }}
        aria-live="polite"
      >
        <Icon name={copied ? "check" : "copy"} size={16} />
        {copied ? "Copied" : "Copy link"}
      </button>
      <button type="button" className={round} aria-label="Share on LinkedIn" onClick={() => open("linkedin", `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url())}`)}>
        {logo("/icons/tools/linkedin.svg")}
      </button>
      <button type="button" className={round} aria-label="Share on WhatsApp" onClick={() => open("whatsapp", `https://wa.me/?text=${encodeURIComponent(`${title} ${url()}`)}`)}>
        {logo("/icons/tools/whatsapp.svg")}
      </button>
      <button type="button" className={round} aria-label="Share on X" onClick={() => open("x", `https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url())}`)}>
        {logo("/icons/tools/x.svg")}
      </button>
      {save ? <span className="ml-auto">{save}</span> : null}
    </div>
  );
}
