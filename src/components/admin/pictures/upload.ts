"use client";
import { useCallback } from "react";
import { MAX_PICTURE, PICTURE_TYPES } from "@/lib/pictures";
import { useAdminApi } from "../kit";

/** One picture in the library. */
export type MediaItem = { id: string; url: string; path?: string; name: string | null; alt: string | null; width: number | null; height: number | null; mime?: string; size?: number; created_at?: string; created_by?: string };

/** Pixel size of a picture file, read in the browser. */
export async function sizeOf(file: Blob): Promise<{ w: number; h: number } | null> {
  if (file.type === "image/svg+xml") {
    const text = await file.text();
    const tag = text.match(/<svg[^>]*>/i)?.[0] ?? "";
    const vb = tag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    const w = parseFloat(tag.match(/\swidth\s*=\s*["']?([\d.]+)/i)?.[1] ?? vb?.[1] ?? "");
    const h = parseFloat(tag.match(/\sheight\s*=\s*["']?([\d.]+)/i)?.[1] ?? vb?.[2] ?? "");
    return w > 0 && h > 0 ? { w: Math.round(w), h: Math.round(h) } : null;
  }
  try {
    const bmp = await createImageBitmap(file);
    const out = { w: bmp.width, h: bmp.height };
    bmp.close();
    return out;
  } catch {
    return null;
  }
}

/**
 * Uploads to the picture library. JPG, PNG and WebP go straight to storage with a
 * signed link, then get added to the library; SVGs go through the server's safety check.
 */
export function usePictureUpload() {
  const { send } = useAdminApi();
  return useCallback(
    async (file: Blob, opts: { name?: string; alt?: string; parent?: string } = {}): Promise<MediaItem> => {
      const name = opts.name || (file as File).name || "picture";
      if (!PICTURE_TYPES.includes(file.type)) throw new Error("Use a JPG, PNG, WebP or SVG picture.");
      if (file.size > MAX_PICTURE) throw new Error("Pictures can be up to 8 MB. Make it smaller and try again.");
      if (file.type === "image/svg+xml") {
        const out = await send<{ media: MediaItem }>("/api/admin/upload", "POST", { target: "svg", name, svg: await file.text(), alt: opts.alt });
        return out.media;
      }
      const dims = await sizeOf(file);
      const signed = await send<{ uploadUrl: string; key: string }>("/api/admin/upload", "POST", { target: "image", name, type: file.type, size: file.size });
      const put = await fetch(signed.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!put.ok) throw new Error("The upload didn't finish. Check your connection and try again.");
      const out = await send<{ media: MediaItem }>("/api/admin/media", "POST", { key: signed.key, name, alt: opts.alt, w: dims?.w, h: dims?.h, parent: opts.parent });
      return out.media;
    },
    [send],
  );
}

/** Copies a picture from someone else's link (a paste) into the library. */
export function usePictureImport() {
  const { send } = useAdminApi();
  return useCallback(async (url: string, alt?: string) => (await send<{ media: MediaItem }>("/api/admin/media/import", "POST", { url, alt })).media, [send]);
}

/** A data: link (pictures pasted from Word or a screenshot) as a file. */
export function dataUrlToBlob(url: string): Blob | null {
  const m = url.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

/** Loads a picture so it can be drawn on a canvas (storage allows this). */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That picture didn't load."));
    img.src = src;
  });
}

/** Cuts a rectangle out of a picture (in its own pixels), at most `maxW` wide, as WebP. */
export async function cropToBlob(src: string, box: { x: number; y: number; w: number; h: number }, maxW: number): Promise<Blob> {
  const img = await loadImage(src);
  const scale = Math.min(1, maxW / box.w);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.w * scale);
  canvas.height = Math.round(box.h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't crop pictures.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't crop that picture."))), "image/webp", 0.9));
}
