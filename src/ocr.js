/* OCR for scanned resumes (Tesseract.js, English). Everything is served from /ocr (see scripts/copy-ocr.mjs).
   Recognised lines become the same "pieces" the PDF pipeline uses, so columns/sections/bullets work unchanged. */
import { createWorker } from "tesseract.js";

let worker, onProg = () => {};
// Workers resolve relative paths against their own URL, so hand them absolute URLs (works under any base path).
const abs = (p) => new URL(import.meta.env.BASE_URL + p, document.baseURI).href;
async function getWorker() {
  if (!worker) worker = await createWorker("eng", 1, { workerPath: abs("ocr/worker.min.js"), corePath: abs("ocr/core"), langPath: abs("ocr/lang"), gzip: true, logger: (m) => m.status === "recognizing text" && onProg(m.progress) });
  return worker;
}

const linesOf = (data) => data.lines || (data.blocks || []).flatMap((b) => (b.paragraphs || []).flatMap((p) => p.lines || []));
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * q)] || 0; };

/* Share of dark pixels in a line's box: bold text is visibly denser, which is how we recover bold from a scan. */
function density(ctx, b) {
  const x = Math.max(0, b.x0), y = Math.max(0, b.y0), w = Math.max(1, Math.min(ctx.canvas.width - x, b.x1 - b.x0)), h = Math.max(1, Math.min(ctx.canvas.height - y, b.y1 - b.y0));
  const d = ctx.getImageData(x, y, w, h).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 120) n++;
  return n / (w * h);
}

/* canvas -> pieces in 794px-wide page space (s = 794 / canvas.width) */
export async function ocrCanvas(cv, s, progress = () => {}) {
  onProg = progress;
  const w = await getWorker(), { data } = await w.recognize(cv, {}, { blocks: true });
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  // Split each OCR line wherever words are far apart, so text on both sides of a column gutter becomes separate pieces.
  const segs = [];
  for (const l of linesOf(data)) {
    const ws = (l.words || []).filter((x) => x.text && x.text.trim()), fs = ((l.bbox.y1 - l.bbox.y0) * s) / 0.9;
    if (!ws.length) { segs.push({ text: (l.text || "").replace(/\s+/g, " ").trim(), bbox: l.bbox, confidence: l.confidence }); continue; }
    let cur = null;
    for (const x of ws) {
      if (cur && (x.bbox.x0 - cur.bbox.x1) * s <= Math.max(fs * 1.6, 8)) { cur.text += " " + x.text.trim(); cur.bbox.x1 = x.bbox.x1; }
      else { cur = { text: x.text.trim(), bbox: { x0: x.bbox.x0, x1: x.bbox.x1, y0: l.bbox.y0, y1: l.bbox.y1 }, confidence: l.confidence }; segs.push(cur); }
    }
  }
  const lines = segs.filter((l) => l.text.length >= 2 && l.confidence >= 35 && (l.text.match(/[A-Za-z0-9]/g) || []).length >= l.text.length * 0.5);
  // OCR often reads a bullet dot as a stray symbol (« © * e o ...): put the bullet back so lists keep their structure.
  lines.forEach((l) => { l.text = l.text.replace(/^([«»©®¢°¶§*·•●○◦▪■+~]|[eo](?=\s+[A-Z]))\s*/, "•  "); });
  const dens = lines.map((l) => (l.text.length >= 4 ? density(ctx, l.bbox) : 0)), m = pct(dens.filter(Boolean), 0.3); // plain-text baseline
  return lines.map((l, i) => {
    const b = l.bbox, h = (b.y1 - b.y0) * s;
    return { text: l.text, x0: b.x0 * s, x1: b.x1 * s, y: b.y1 * s, fs: h / 0.9, n: l.text.length, b: 0, serif: false, bold: dens[i] > m * 1.28, ocr: true };
  });
}
