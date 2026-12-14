/* Download a PDF with real, selectable text (good for applicant tracking systems) without the print dialog.
   It reads the laid-out page from the DOM: every text line's position, and the filled shapes. Uses the standard
   PDF fonts (Helvetica / Times), so characters outside Western European text are replaced and reported. */
const PH = 1123, PW = 794;
const OK = /[\u0020-\u007E\u00A0-\u00FF\u2022\u2013\u2014\u2018\u2019\u201C\u201D\u2026\u20AC\u2122]/;
const rgb = (s) => { const m = (s || "").match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };

export async function exportPdf(pageEl, z, pages, name) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "px", format: [PW, PH], hotfixes: ["px_scaling"], compress: true });
  for (let i = 1; i < pages; i++) doc.addPage([PW, PH]);
  doc.setProperties({ title: (name || "Resume") + " — Resume" });
  const base = pageEl.getBoundingClientRect(), X = (v) => (v - base.left) / z, Y = (v) => (v - base.top) / z;
  let replaced = 0;
  const clean = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").split("").map((ch) => (OK.test(ch) ? ch : (replaced++, "?"))).join("");
  const at = (y) => { const k = Math.min(pages - 1, Math.max(0, Math.floor(y / PH))); doc.setPage(k + 1); return y - k * PH; };

  for (const el of pageEl.querySelectorAll(".el")) {
    const cs = getComputedStyle(el), bg = rgb(cs.backgroundColor), r = el.getBoundingClientRect();
    if (bg.a > 0.05 && !el.classList.contains("hv")) { // filled rectangles, lines and section fills
      const y0 = Y(r.top), k = Math.floor(y0 / PH), y1 = Y(r.bottom);
      doc.setPage(Math.min(pages, k + 1)); doc.setFillColor(bg.r, bg.g, bg.b);
      doc.rect(X(r.left), y0 - k * PH, r.width / z, Math.min(y1, (k + 1) * PH) - y0, "F");
    }
  }
  for (const el of pageEl.querySelectorAll(".el")) {
    const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (!node) continue;
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), col = rgb(cs.color), serif = /georgia|times|serif/i.test(cs.fontFamily) && !/arial|helvetica|sans/i.test(cs.fontFamily);

    const text = node.textContent, rg = document.createRange(), lines = [];
    let cur = null;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "\n") continue;
      rg.setStart(node, i); rg.setEnd(node, i + 1);
      const q = rg.getClientRects()[0]; if (!q) continue;
      if (!cur || Math.abs(q.top - cur.top) > fs * 0.4 * z) { cur = { top: q.top, bottom: q.bottom, left: q.left, s: "" }; lines.push(cur); }
      cur.s += text[i];
    }
    for (const l of lines) {
      const s = l.s.replace(/\s+$/, ""); if (!s) continue;
      const y = at(Y(l.bottom) - fs * 0.21); // at() switches page, which resets font + colour, so set them after it
      doc.setFont(serif ? "times" : "helvetica", +cs.fontWeight >= 600 ? "bold" : "normal");
      doc.setFontSize(fs * 0.75); // jsPDF font sizes are points; the page is laid out in CSS pixels (1px = 0.75pt)
      doc.setTextColor(col.r, col.g, col.b);
      doc.text(clean(s), X(l.left), y, { baseline: "alphabetic" });
    }
  }
  doc.save(((name || "resume").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || "resume") + ".pdf");
  return replaced;
}
