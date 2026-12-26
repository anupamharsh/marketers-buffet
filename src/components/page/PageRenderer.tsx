"use client";
import { useEffect, type ReactNode } from "react";
import { contrast, type PageKey, type PageLayout, type SectionConf } from "@/content/page-layout";
import { Banner } from "@/components/home/Banner";
import { AboutSection, AiSection, AutomationsSection, BlogSection, CallSection, MasterclassSection, NewsletterSection, TemplatesSection, type HomeData } from "@/components/home/Sections";
import { StickerFooter } from "@/components/stickers/StickerFooter";
import { FixedBand, SectionProvider, StickerMapCtx } from "./Section";
import type { StickerMap } from "@/content/sticker-lib";
import { PageHeaderSection, ReadyCta, ReadyQuote, ReadySplit, ReadyText, type HeaderData } from "./Ready";
import { editStore, toEditor, useEdit } from "./store";

/*
 * Renders an editable page from its section list. On the live site that is the published
 * list. Inside the page editor's frame (?mb-edit=1) the editor window sends the draft and
 * receives clicks, typing and sticker moves. With ?mb-draft=<link> it shows a shared draft.
 */

export type HomeBits = { data: HomeData; banner: { title: string; line: string; quick: string[] } };

function render(c: SectionConf, home: HomeBits | undefined, header: HeaderData | undefined, slots: Record<string, ReactNode>) {
  switch (c.type) {
    case "home.banner":
      return home ? <Banner {...home.banner} /> : null;
    case "home.blog":
      return home ? <BlogSection d={home.data} /> : null;
    case "home.automations":
      return home ? <AutomationsSection d={home.data} /> : null;
    case "home.ai":
      return home ? <AiSection d={home.data} /> : null;
    case "home.templates":
      return home ? <TemplatesSection d={home.data} /> : null;
    case "home.masterclasses":
      return home ? <MasterclassSection d={home.data} /> : null;
    case "home.newsletter":
      return home ? <NewsletterSection d={home.data} /> : null;
    case "home.call":
      return home ? <CallSection d={home.data} /> : null;
    case "home.about":
      return home ? <AboutSection d={home.data} /> : null;
    case "home.stickers":
      return home ? <StickerFooter title={home.data.copy["home.footer.title"]} text={home.data.copy["home.footer.text"]} /> : null;
    case "header":
      return header ? <PageHeaderSection h={header} /> : null;
    case "fixed":
      return slots[c.id] ? <FixedBand>{slots[c.id]}</FixedBand> : null;
    case "ready.text":
      return <ReadyText />;
    case "ready.split":
      return <ReadySplit />;
    case "ready.cta":
      return <ReadyCta />;
    case "ready.quote":
      return <ReadyQuote />;
    default:
      return null;
  }
}

const rgb = (s: string) => {
  const m = s.match(/\d+(\.\d+)?/g);
  return m && m.length >= 3 ? `#${m.slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, "0")).join("")}` : null;
};
/** The colour behind an element: the nearest ancestor with a solid background. */
function bgOf(el: Element | null): string {
  while (el) {
    const c = getComputedStyle(el).backgroundColor;
    if (c && !/rgba\(.*,\s*0\)$/.test(c) && c !== "transparent") return rgb(c) ?? "#ffffff";
    el = el.parentElement;
  }
  return "#ffffff";
}

/** Stickers over words or buttons, checked at nine points of each sticker. */
function overlaps() {
  const out: { section: string; id: string; covers: "button" | "text" }[] = [];
  document.querySelectorAll<HTMLElement>("[data-mb-sticker]").forEach((st) => {
    const r = st.getBoundingClientRect();
    if (!r.width || getComputedStyle(st).display === "none") return;
    const section = st.closest("[data-mb-sec]")?.getAttribute("data-mb-sec") ?? "";
    let covers: "button" | "text" | null = null;
    for (const fx of [0.2, 0.5, 0.8])
      for (const fy of [0.2, 0.5, 0.8]) {
        const under = document.elementsFromPoint(r.left + r.width * fx, r.top + r.height * fy).filter((e) => !st.contains(e));
        for (const e of under) {
          if (e.closest("a, button, input, textarea, select, [role=button], form")) {
            covers = "button";
            break;
          }
          if (!covers && e.closest("h1, h2, h3, h4, p, li, label, figcaption") && (e.textContent ?? "").trim()) covers = "text";
        }
      }
    if (covers) out.push({ section, id: st.getAttribute("data-mb-sticker")!, covers });
  });
  return out;
}

export function PageRenderer({ page, layout, now, home, header, slots = {}, stickers = {} }: { page: PageKey; layout: PageLayout; now: string; home?: HomeBits; header?: HeaderData; slots?: Record<string, ReactNode>; stickers?: StickerMap }) {
  const e = useEdit();
  const shown = e.mode !== "live" && e.layout ? e.layout : layout;

  // Edit and preview modes.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("mb-edit") === "1" && window.parent !== window) {
      document.documentElement.classList.add("mb-editing");
      editStore.set({ mode: "edit" });
      const onMsg = (ev: MessageEvent) => {
        if (ev.origin !== window.location.origin || !ev.data?.mb || ev.data.type !== "state") return;
        editStore.set({ layout: ev.data.layout, copy: ev.data.copy ?? {}, site: ev.data.site, selected: ev.data.selected ?? {}, ...(ev.data.stickers ? { stickers: ev.data.stickers } : {}) });
      };
      window.addEventListener("message", onMsg);
      // In the editor, links and forms don't leave the page: a click picks what it's on.
      const onClick = (ev: MouseEvent) => {
        const t = ev.target as HTMLElement;
        if (t.closest(".mb-txt, [data-mb-sticker]")) return;
        const a = t.closest("a, button, [role=button], input[type=submit]");
        if (a && !t.closest("[data-mb-slot]")) ev.preventDefault();
        const sec = t.closest("[data-mb-sec]")?.getAttribute("data-mb-sec");
        if (sec && !t.closest("[data-mb-slot]")) toEditor({ type: "select", section: sec });
        else if (t.closest("header.site-header, footer")) toEditor({ type: "select", section: t.closest("footer") ? "@footer" : "@menu" });
      };
      const onSubmit = (ev: Event) => ev.preventDefault();
      // Stickers dragged in from the editor's drawer.
      const onOver = (ev: DragEvent) => {
        if (ev.dataTransfer?.types.includes("application/x-mb-sticker") && (ev.target as HTMLElement).closest("[data-mb-sec]")) ev.preventDefault();
      };
      const onDrop = (ev: DragEvent) => {
        const raw = ev.dataTransfer?.getData("application/x-mb-sticker");
        const band = (ev.target as HTMLElement).closest("[data-mb-sec]") as HTMLElement | null;
        if (!raw || !band) return;
        ev.preventDefault();
        const r = band.getBoundingClientRect();
        toEditor({ type: "sticker-add", section: band.getAttribute("data-mb-sec"), sticker: JSON.parse(raw), x: Math.round(((ev.clientX - r.left) / r.width) * 1000) / 10, y: Math.round(((ev.clientY - r.top) / r.height) * 1000) / 10, phone: window.innerWidth < 768 });
      };
      document.addEventListener("click", onClick, true);
      document.addEventListener("submit", onSubmit, true);
      document.addEventListener("dragover", onOver);
      document.addEventListener("drop", onDrop);
      toEditor({ type: "ready", page });
      return () => {
        window.removeEventListener("message", onMsg);
        document.removeEventListener("click", onClick, true);
        document.removeEventListener("submit", onSubmit, true);
        document.removeEventListener("dragover", onOver);
        document.removeEventListener("drop", onDrop);
      };
    }
    const token = p.get("mb-draft");
    if (token) {
      fetch(`/api/pages/draft?token=${encodeURIComponent(token)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d) return;
          if (d.key === "site") editStore.set({ mode: "preview", site: d.site });
          else if (d.key === page) editStore.set({ mode: "preview", layout: d.layout, copy: d.copy ?? {} });
        })
        .catch(() => {});
    }
  }, [page]);

  // Editor: outline the picked section, then report stickers over words and hard-to-read text.
  useEffect(() => {
    if (e.mode !== "edit") return;
    document.querySelectorAll(".mb-sec-on").forEach((x) => x.classList.remove("mb-sec-on"));
    if (e.selected.section) document.querySelector(`[data-mb-sec="${CSS.escape(e.selected.section)}"]`)?.classList.add("mb-sec-on");
    const t = setTimeout(() => {
      let low: { section: string; slot: string; ratio: number } | null = null;
      if (e.selected.section) {
        const sec = document.querySelector(`[data-mb-sec="${CSS.escape(e.selected.section)}"]`);
        sec?.querySelectorAll<HTMLElement>("[data-mb-slot]").forEach((el) => {
          const fg = rgb(getComputedStyle(el).color);
          if (!fg) return;
          const ratio = contrast(fg, bgOf(el.parentElement));
          if (!low || ratio < low.ratio) low = { section: e.selected.section!, slot: el.getAttribute("data-mb-slot")!, ratio: Math.round(ratio * 10) / 10 };
        });
      }
      toEditor({ type: "checks", overlaps: overlaps(), contrast: low });
    }, 500);
    return () => clearTimeout(t);
  }, [e.mode, e.layout, e.copy, e.selected]);

  return (
    <StickerMapCtx.Provider value={e.stickers ? { ...stickers, ...e.stickers } : stickers}>
      {shown.sections.map((c, i, all) => {
        if (c.hidden && e.mode !== "edit") return null;
        const node = render(c, home, header, slots);
        if (!node) return null;
        // A section moved to the top gets room under the fixed menu (the banner and headers have it already).
        const first = all.findIndex((x) => !x.hidden || e.mode === "edit") === i && !["home.banner", "header", "fixed"].includes(c.type);
        const cls = `${c.hidden ? "mb-sec-hidden" : ""} ${first ? "mb-first" : ""}`.trim();
        return (
          <SectionProvider key={c.id} conf={c} now={now}>
            {cls ? <div className={cls}>{node}</div> : node}
          </SectionProvider>
        );
      })}
    </StickerMapCtx.Provider>
  );
}


