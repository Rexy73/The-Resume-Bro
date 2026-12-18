/* PDF -> editable canvas. Runs fully in the browser (pdf.js).
   Pipeline: text items -> line pieces -> column split -> blocks (headings / paragraphs / bullets)
   -> nested auto-layout frames. Only page 1 for now; scanned PDFs (no text layer) are reported, not guessed. */
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const nid = () => "i" + Math.random().toString(36).slice(2, 9);
const BUL = /^[•●▪■◦∙·*›»–—-]\s*/;
export const SECT = /\b(summary|profile|objective|about|experience|employment|internships?|projects?|education|skills|certifications?|achievements?|awards?|languages|interests|publications|volunteer\w*|contact|references|courses|activities|training|strengths)\b/i;
export const TEAL = "#0E7C86", NAVY = "#0F2A3D", INK = "#1c2430", PW = 698;
export const MAXP = 6;
export const CONTACT = /@|\+?\d[\d\s-]{8,}\d/; // a contact line may be long and still belongs in the header
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

async function readPage(page) {
  const vp = page.getViewport({ scale: 1 }), s = 794 / vp.width, names = {};
  try { await page.getOperatorList(); } catch {}
  const fname = (f) => { if (!(f in names)) { try { names[f] = page.commonObjs.get(f).name || ""; } catch { names[f] = ""; } } return names[f]; };
  const tc = await page.getTextContent(), items = [];
  for (const it of tc.items) {
    if (!it.str) continue;
    const [a, b, , , e, f] = it.transform, fs = Math.hypot(a, b) * s;
    if (!fs || isNaN(fs)) continue;
    const fn = fname(it.fontName);
    items.push({ str: it.str, x: e * s, y: (vp.height - f) * s, w: it.width * s, fs, bold: /bold|black|heavy|semibold|demi/i.test(fn), serif: /georgia|times|garamond|cambria|palatino|book|serif/i.test(fn) && !/sans/i.test(fn) });
  }
  return items;
}

/* Merge text items into line pieces: same baseline, small horizontal gaps. Big gaps (column gutters) split pieces. */
function toPieces(items) {
  const rows = [];
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const it of items) { const r = rows.find((r) => Math.abs(r.y - it.y) < Math.max(2, it.fs * 0.45)); r ? r.items.push(it) : rows.push({ y: it.y, items: [it] }); }
  const out = [];
  for (const r of rows) {
    r.items.sort((a, b) => a.x - b.x);
    let cur = null;
    for (const it of r.items) {
      if (cur && it.x - cur.x1 <= Math.max(it.fs * 1.6, 8)) { cur.text += (it.x - cur.x1 > it.fs * 0.15 && !/\s$/.test(cur.text) && !/^\s/.test(it.str) ? " " : "") + it.str; cur.x1 = it.x + it.w; cur.n += it.str.length; cur.b += it.bold ? it.str.length : 0; }
      else { cur = { text: it.str, x0: it.x, x1: it.x + it.w, y: r.y, fs: it.fs, n: it.str.length, b: it.bold ? it.str.length : 0, serif: it.serif }; out.push(cur); }
    }
  }
  out.forEach((p) => { p.text = p.text.replace(/\s+/g, " ").trim(); p.bold = p.b > p.n / 2; });
  return out.filter((p) => p.text);
}

/* Find a vertical gutter that no (non-full-width) line crosses, with real content on both sides. */
function findSplit(ps, minX, maxX) {
  const use = ps.filter((p) => p.x1 - p.x0 < (maxX - minX) * 0.85), cov = new Uint16Array(Math.ceil(maxX) + 3);
  use.forEach((p) => { for (let x = Math.floor(p.x0); x <= Math.ceil(p.x1); x++) cov[x]++; });
  let best = null, run = null;
  for (let x = Math.floor(minX); x <= Math.ceil(maxX) + 1; x++) {
    if (cov[x] <= 1) { if (run === null) run = x; } // tolerate one stray line crossing the gutter
    else { if (run !== null && x - run >= 14 && (!best || x - run > best.b - best.a)) best = { a: run, b: x }; run = null; }
  }
  if (!best) return null;
  // Each side must look like a real column: enough lines, enough text, and a shared left edge
  // (this rejects things like a stray run of right-aligned dates being mistaken for a sidebar).
  const tot = use.reduce((n, p) => n + p.text.length, 0);
  const column = (side) => {
    if (side.length < 3 || side.reduce((n, p) => n + p.text.length, 0) < tot * 0.03) return false;
    const buckets = {}; side.forEach((p) => { const k = Math.round(p.x0 / 3); buckets[k] = (buckets[k] || 0) + 1; });
    return Math.max(...Object.values(buckets)) / side.length >= 0.55;
  };
  return column(use.filter((p) => p.x1 <= best.a + 1)) && column(use.filter((p) => p.x0 >= best.b - 1)) ? best : null;
}

export const isHead = (p, body) => {
  const t = p.text;
  if (t.length > 40 || BUL.test(t) || (/[.,;:]$/.test(t) && t.length > 25)) return false;
  const words = t.split(/\s+/).length, caps = t === t.toUpperCase() && /[A-Z]/.test(t), strong = p.bold || p.fs > body * 1.12 || caps || p.ocr; // scans lose bold/size cues, so a short known section word is enough
  if (p.fs > body * 1.15 && words <= 5 && t.length <= 32 && !/[.,;:|@]/.test(t)) return true; // clearly larger than body text
  return (SECT.test(t) && words <= 4 && strong) || (caps && !/\d/.test(t) && /[A-Za-z]{3}/.test(t) && words <= 5 && strong && t.length <= 32 && p.fs >= body * 0.95);
};

/* Lines of one column/band -> blocks: headings and text (paragraphs, role lines, merged bullet lists). */
function toBlocks(ps, colX0, colX1, body) {
  const out = [], colW = Math.max(60, colX1 - colX0);
  let prev = null;
  for (const p of ps) {
    if (isHead(p, body)) { out.push({ k: "h", text: p.text }); prev = null; continue; }
    const bullet = BUL.test(p.text), text = bullet ? p.text.replace(BUL, "").trim() : p.text;
    const same = prev && !bullet && !prev.head && Math.abs(p.fs - prev.fs) < 0.8 && p.bold === prev.bold && p.y - prev.y > 0 && p.y - prev.y < prev.fs * 1.8 && p.x0 >= prev.x0 - 3 && p.x0 <= prev.x0 + 26;
    if (same) { const b = out[out.length - 1], hard = prev.x1 < colX1 - colW * 0.22; b.lines[b.lines.length - 1] += (hard ? "" : " ") + (hard ? "" : text); if (hard) b.lines.push(text); prev = { ...p, x0: prev.x0 }; continue; }
    out.push({ k: "t", lines: [text], bullet, fs: p.fs, bold: p.bold, serif: p.serif });
    prev = p;
  }
  const merged = []; // consecutive bullets become one element
  for (const b of out) { const l = merged[merged.length - 1]; if (b.k === "t" && b.bullet && l && l.k === "t" && l.bullet) l.items.push(b.lines.join("\n")); else merged.push(b.k === "t" && b.bullet ? { ...b, items: [b.lines.join("\n")] } : b); }
  return merged;
}

export const T = (p, text, o = {}) => ({ id: nid(), type: "text", p, x: 0, y: 0, w: 100, h: 20, text, fs: 12, fw: 400, color: INK, align: "left", ...o });
export const F = (name, p, o = {}) => ({ id: nid(), type: "frame", name, p, x: 0, y: 0, w: 100, h: 0, dir: "col", gap: 6, pad: 0, ...o });
const body = (b, body) => ({ fs: clamp(Math.round(b.fs * 2) / 2, 9, 20), fw: b.bold ? 600 : 400, font: b.serif ? "Georgia, serif" : undefined });

/* Blocks -> frames + text inside `parent`. Leading headless blocks go into an "Unsorted" frame (or loose, when `loose`). */
export function emit(blocks, parent, els, rep, where, loose) {
  let sec = null, uns = null;
  const put = (b) => {
    const target = sec || (loose ? parent : (uns = uns || (els.push(F("Unsorted", parent.id)), els[els.length - 1], rep.unsorted++, els[els.length - 1])));
    const tid = target.id;
    if (sec) sec.n++; else if (!loose) uns.n = (uns.n || 0) + 1;
    els.push(b.items ? T(tid, b.items.map((i) => "•  " + i).join("\n"), { fs: clamp(Math.round(b.fs * 2) / 2, 9, 20) }) : T(tid, b.lines.join("\n"), body(b)));
  };
  for (const b of blocks) {
    if (b.k === "h") { sec = F(b.text, parent.id); sec.n = 0; els.push(sec, T(sec.id, b.text, { fs: 14, fw: 700, color: TEAL })); rep.sections.push({ name: b.text, known: SECT.test(b.text), frame: sec, where }); }
    else put(b);
  }
}

/* Order elements parent-before-children and build the review rows. */
export function finalize(els, page_, rep) {
  const order = [], walk = (e) => { order.push(e); els.filter((x) => x.p === e.id).forEach(walk); };
  walk(page_);
  const rows = [{ label: "Name — " + (rep.name || "not found"), ok: !!rep.name }, { label: rep.columns === 2 ? "Layout — 2 columns detected" : "Layout — single column", ok: true },
    ...(rep.pages > 1 ? [{ label: "Pages — " + rep.pages, ok: true }] : []),
    ...rep.sections.map((s) => ({ label: `${s.name} — ${Math.max(0, order.filter((e) => e.p === s.frame.id).length - 1)} block(s)`, ok: s.known })),
    ...(rep.unsorted ? [{ label: "Unsorted — content before the first heading (kept)", ok: false }] : [])];
  return { order, rows };
}

const thumbOf = async (page) => {
  const vp = page.getViewport({ scale: 0.7 }), cv = document.createElement("canvas");
  cv.width = vp.width; cv.height = vp.height;
  await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
  return cv.toDataURL("image/png");
};

export async function importPdf(file, progress = () => {}) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, n = Math.min(pdf.numPages, MAXP);
  let pages = [], page1 = null, ocr = false;
  for (let i = 1; i <= n; i++) {
    const pg = await pdf.getPage(i); if (i === 1) page1 = pg;
    const pp = toPieces(await readPage(pg)); pp.forEach((p) => { p.y += (i - 1) * 10000; }); // keeps pages in reading order
    pages.push(pp);
  }
  if (pages.flat().reduce((a, p) => a + p.text.length, 0) < 30) { // no text layer: it is a scan, so read it with OCR
    ocr = true; pages = [];
    const { ocrCanvas } = await import("./ocr.js");
    for (let i = 1; i <= n; i++) {
      progress(`Reading scanned page ${i} of ${n}…`);
      const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 3 }), cv = document.createElement("canvas");
      cv.width = vp.width; cv.height = vp.height;
      const ctx = cv.getContext("2d", { willReadFrequently: true }); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      await pg.render({ canvasContext: ctx, viewport: vp }).promise;
      const pp = await ocrCanvas(cv, 794 / cv.width, (f) => progress(`Reading scanned page ${i} of ${n}… ${Math.round(f * 100)}%`));
      pp.forEach((p) => { p.y += (i - 1) * 10000; });
      pages.push(pp);
    }
  }
  return build(pages, { numPages: pdf.numPages, ocr, thumb: await thumbOf(page1) });
}

/* A photo or screenshot of a resume (PNG/JPG/WebP) is read with OCR as a single page. */
export async function importImage(file, progress = () => {}) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 2600 / bmp.width), cv = document.createElement("canvas");
  cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  const ctx = cv.getContext("2d", { willReadFrequently: true }); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
  const { ocrCanvas } = await import("./ocr.js");
  progress("Reading image…");
  const pp = await ocrCanvas(cv, 794 / cv.width, (f) => progress(`Reading image… ${Math.round(f * 100)}%`));
  const th = document.createElement("canvas"); th.width = 330; th.height = Math.round(330 * cv.height / cv.width);
  th.getContext("2d").drawImage(cv, 0, 0, th.width, th.height);
  return build([pp], { numPages: 1, ocr: true, thumb: th.toDataURL("image/png") });
}

function build(pages, meta) {
  const ps = pages.flat(), chars = ps.reduce((a, p) => a + p.text.length, 0);
  if (chars < 30) throw new Error("No readable text was found in this file.");
  let acc = 0, bodyFs = 12;
  for (const p of [...ps].sort((a, b) => a.fs - b.fs)) { acc += p.text.length; if (acc >= chars / 2) { bodyFs = p.fs; break; } }
  // Normalise type size so imports look like the rest of the app (a 11pt PDF would otherwise import at ~15px).
  const k = clamp(12 / bodyFs, 0.75, 1.15); ps.forEach((p) => { p.fs *= k; }); bodyFs *= k;
  const minX = Math.min(...ps.map((p) => p.x0)), maxX = Math.max(...ps.map((p) => p.x1)), gut = findSplit(pages[0], minX, maxX);
  const rep = { sections: [], unsorted: 0, warnings: [], columns: gut ? 2 : 1, pages: meta.numPages }, els = [];
  const sortY = (a) => a.sort((x, y) => x.y - y.y || x.x0 - y.x0);
  let top = [], L = [], R = [], bottom = [];
  if (gut) {
    const mid = (gut.a + gut.b) / 2, cross = (p) => p.x0 < gut.a - 2 && p.x1 > gut.b + 2, side = (p) => (p.x0 + p.x1) / 2 < mid;
    const wide = (p) => cross(p) || p.x1 - p.x0 >= (maxX - minX) * 0.85;
    pages.forEach((pp, i) => {
      const narrow = pp.filter((p) => !wide(p));
      if (i > 0) { pp.forEach((p) => (!wide(p) && !side(p) ? R : L).push(p)); return; } // later pages continue the columns
      // Page 1: the column area starts at the first right-column line or left-column heading, whichever is higher.
      const cTop = Math.min(...narrow.filter((p) => !side(p)).map((p) => p.y), ...narrow.filter((p) => side(p) && isHead(p, bodyFs)).map((p) => p.y)), cBot = Math.max(...narrow.map((p) => p.y));
      for (const p of pp) {
        if (wide(p)) (p.y < cTop ? top : p.y > cBot ? bottom : side(p) ? L : R).push(p);
        else if (p.y < cTop - 1) top.push(p);
        else (side(p) ? L : R).push(p);
      }
    });
  } else top = ps;
  [top, L, R, bottom].forEach(sortY);
  const page_ = F("Page", undefined, { x: 48, y: 44, w: PW, gap: 16 }), head = F("Header", page_.id, { gap: 4 });
  els.push(page_, head);
  const take = top.length ? top : L;
  if (take.length) {
    const hd = [take[0]];
    for (let i = 1; i < take.length; i++) { const p = take[i], q = take[i - 1]; if (isHead(p, bodyFs) || BUL.test(p.text) || p.text.length > (CONTACT.test(p.text) ? 140 : 75) || p.fs > take[0].fs || p.y - q.y > Math.max(q.fs * 2.4, 30)) break; hd.push(p); }
    take.splice(0, hd.length);
    hd.forEach((p, i) => els.push(T(head.id, p.text, i === 0 ? { fs: clamp(Math.round(p.fs), 14, 36), fw: 700, color: NAVY, font: p.serif ? "Georgia, serif" : undefined } : { fs: clamp(Math.round(p.fs * 2) / 2, 9, 16), fw: p.bold ? 600 : 400, color: i === 1 && !CONTACT.test(p.text) ? TEAL : "#4a5565" })));
    rep.name = hd[0].text;
  }
  emit(toBlocks(top, minX, maxX, bodyFs), page_, els, rep, "top", true);
  if (gut) {
    const cols = F("Columns", page_.id, { dir: "row", gap: 0 }), tot = maxX - minX, lw = Math.round(PW * (gut.a - minX) / tot), rw = Math.round(PW * (maxX - gut.b) / tot);
    cols.gap = Math.max(12, PW - lw - rw);
    const lf = F("Main column", cols.id, { w: lw, gap: 18 }), rf = F("Sidebar", cols.id, { w: rw, gap: 18 });
    els.push(cols, lf, rf);
    emit(toBlocks(L, minX, gut.a, bodyFs), lf, els, rep, "left");
    emit(toBlocks(R, gut.b, maxX, bodyFs), rf, els, rep, "right");
  }
  emit(toBlocks(bottom, minX, maxX, bodyFs), page_, els, rep, "bottom", true);
  if (meta.numPages > MAXP) rep.warnings.push(`This PDF has ${meta.numPages} pages. The first ${MAXP} were imported.`);
  if (meta.ocr) rep.warnings.push("This is a scan, so the text was read with OCR. Please proofread it: wrong characters, and guessed bold, are possible. Colours are not carried over.");
  if (!rep.sections.length) rep.warnings.push("No section headings were recognised, so content was kept as plain blocks.");
  const { order, rows } = finalize(els, page_, rep);
  return { els: order, thumb: meta.thumb, ocr: !!meta.ocr, report: { rows, warnings: rep.warnings } };
}
