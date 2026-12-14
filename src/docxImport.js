/* Word (.docx) -> editable canvas. mammoth turns the document into clean HTML (real headings, lists, bold),
   which maps to the same sections the PDF importer builds. Tables are flattened into one column. */
import * as mammoth from "mammoth";
import { emit, finalize, isHead, T, F, TEAL, NAVY, PW, CONTACT } from "./pdfImport.js";

// textContent that keeps soft line breaks (<br>) as newlines
const txt = (el) => { const c = el.cloneNode(true); c.querySelectorAll("br").forEach((b) => b.replaceWith("\n")); return c.textContent.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim(); };

export async function importDocx(file) {
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const doc = new DOMParser().parseFromString(html, "text/html"), items = [];
  let tables = 0;
  const walk = (node) => {
    for (const el of node.children) {
      const tag = el.tagName.toLowerCase();
      if (tag === "ul" || tag === "ol") el.querySelectorAll("li").forEach((li) => txt(li) && items.push({ k: "li", text: txt(li) }));
      else if (tag === "table") { tables++; el.querySelectorAll("td,th").forEach(walk); }
      else if (/^h[1-6]$/.test(tag)) txt(el) && items.push({ k: "h", text: txt(el).replace(/\s+/g, " ") });
      else if (tag === "p") {
        const t = txt(el), f = el.firstElementChild;
        if (t) items.push({ k: "p", text: t, bold: !!f && f.tagName === "STRONG" && f.textContent.replace(/\s+/g, " ").trim() === t });
      } else walk(el);
    }
  };
  walk(doc.body);
  if (items.reduce((n, i) => n + i.text.length, 0) < 30) throw new Error("This Word file has no readable text.");
  const rep = { sections: [], unsorted: 0, warnings: [], columns: 1, pages: 1 }, els = [];
  const page_ = F("Page", undefined, { x: 48, y: 44, w: PW, gap: 16 }), head = F("Header", page_.id, { gap: 4 });
  els.push(page_, head);
  const hd = [items.shift()];
  while (items.length && items[0].k === "p" && items[0].text.length <= (CONTACT.test(items[0].text) ? 140 : 75) && !isHead({ text: items[0].text, bold: items[0].bold, fs: 12 }, 12)) hd.push(items.shift());
  hd.forEach((p, i) => els.push(T(head.id, p.text, i === 0 ? { fs: 28, fw: 700, color: NAVY } : { fs: 12, fw: p.bold ? 600 : 400, color: i === 1 && !CONTACT.test(p.text) ? TEAL : "#4a5565" })));
  rep.name = hd[0].text;
  const blocks = [];
  for (const it of items) {
    if (it.k === "h" || (it.k === "p" && isHead({ text: it.text, bold: it.bold, fs: 12 }, 12))) blocks.push({ k: "h", text: it.text });
    else if (it.k === "li") { const l = blocks[blocks.length - 1]; if (l && l.k === "t" && l.bullet) l.items.push(it.text); else blocks.push({ k: "t", bullet: true, items: [it.text], fs: 12, bold: false }); }
    else blocks.push({ k: "t", lines: [it.text], bullet: false, fs: 12, bold: !!it.bold });
  }
  emit(blocks, page_, els, rep, "top", true);
  if (tables) rep.warnings.push("This document uses a table layout. Its cells were flattened into a single column; drag sections to rearrange them.");
  if (!rep.sections.length) rep.warnings.push("No section headings were recognised, so content was kept as plain blocks.");
  const { order, rows } = finalize(els, page_, rep);
  const preview = [hd.map((h) => h.text).join("\n"), ...items.slice(0, 14).map((i) => (i.k === "li" ? "•  " : "") + i.text)].join("\n").slice(0, 700);
  return { els: order, thumb: null, preview, report: { rows, warnings: rep.warnings } };
}
