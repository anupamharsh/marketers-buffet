/*
 * Cleans what is pasted from Google Docs, Word, Notion or ChatGPT before the editor
 * reads it: keeps headings, bold, italics, links, lists, tables and pictures, and drops
 * outside fonts, colours and odd spacing (the editor has no marks for those, so their
 * styles are ignored). Runs in the browser only.
 */

function rename(doc: Document, el: Element, tag: string) {
  const n = doc.createElement(tag);
  for (const a of Array.from(el.attributes)) if (a.name !== "class") n.setAttribute(a.name, a.value);
  while (el.firstChild) n.appendChild(el.firstChild);
  el.replaceWith(n);
}

const wordListPara = (el: Element) => el.tagName === "P" && (/MsoListParagraph/i.test(el.className) || /mso-list\s*:\s*l\d/i.test(el.getAttribute("style") || ""));

/** Word writes lists as paragraphs with a fake bullet: turn runs of them back into lists. */
function wordLists(doc: Document) {
  const seen = new Set<Element>();
  for (const p of Array.from(doc.querySelectorAll("p"))) {
    if (seen.has(p) || !wordListPara(p)) continue;
    const run: Element[] = [];
    let el: Element | null = p;
    while (el && wordListPara(el)) {
      run.push(el);
      seen.add(el);
      el = el.nextElementSibling;
    }
    const marker = run[0].querySelector('[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]')?.textContent ?? "";
    const list = doc.createElement(/^\s*[\dA-Za-z]{1,3}[.)]/.test(marker) ? "ol" : "ul");
    for (const item of run) {
      item.querySelectorAll('[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]').forEach((s) => s.remove());
      const li = doc.createElement("li");
      li.innerHTML = item.innerHTML;
      list.appendChild(li);
    }
    run[0].replaceWith(list);
    run.slice(1).forEach((x) => x.remove());
  }
}

export function cleanPastedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("style, meta, link, script, title, xml, o\\:p, br.Apple-interchange-newline").forEach((e) => e.remove());
  // The site uses headings 2 to 4 (heading 1 is the page title).
  doc.querySelectorAll("h1").forEach((h) => rename(doc, h, "h2"));
  doc.querySelectorAll("h5, h6").forEach((h) => rename(doc, h, "h4"));
  // ChatGPT and code sites put a header ("python  Copy code") inside the code block: keep only the code.
  doc.querySelectorAll("pre").forEach((pre) => {
    const code = pre.querySelector("code");
    const text = (code ?? pre).textContent ?? "";
    const lang = code?.className.match(/language-([\w+#-]+)/)?.[1];
    const c = doc.createElement("code");
    if (lang) c.className = `language-${lang}`;
    c.textContent = text.replace(/\n$/, "");
    pre.replaceChildren(c);
  });
  wordLists(doc);
  // Empty spacer paragraphs and Word's &nbsp; lines.
  doc.querySelectorAll("p").forEach((p) => {
    if (!p.textContent?.replace(/\u00a0/g, " ").trim() && !p.querySelector("img")) p.remove();
  });
  // Colours, fonts and sizes: removed, except the weight, slant and lines that mean bold, italic, underline, strike.
  doc.querySelectorAll("[style]").forEach((el) => {
    const s = (el as HTMLElement).style;
    const keep = [
      s.fontWeight && `font-weight:${s.fontWeight}`,
      s.fontStyle === "italic" && "font-style:italic",
      /underline|line-through/.test(s.textDecoration || s.textDecorationLine || "") && `text-decoration:${s.textDecoration || s.textDecorationLine}`,
      ["center", "right"].includes(s.textAlign) && `text-align:${s.textAlign}`,
    ].filter(Boolean);
    if (keep.length) el.setAttribute("style", keep.join(";"));
    else el.removeAttribute("style");
  });
  return doc.body.innerHTML;
}

/** Plain text as paragraphs (the "Paste as plain text" button). */
export function plainParagraphs(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}|\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] }));
}
