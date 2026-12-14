/* Auto-layout engine. Elements may have a parent frame (`p`). Frames stack their children in a
   column (default) or a row. Text height is measured from its content, so growing text pushes
   everything below it. layout() is pure: it returns elements with derived x / y / w / h. */
export const PH = 1123, MARGIN = 44; // A4 page height and top/bottom margin (px)
/* A leaf that would cross the bottom margin moves to the top of the next page (headings carry their first line with them). */
const brk = (y, need) => { const limit = (Math.floor(y / PH) + 1) * PH - MARGIN; return y + need > limit && need < PH - 2 * MARGIN ? (Math.floor(y / PH) + 1) * PH + MARGIN : y; };
const cache = new Map();
let probe;
const FONT = 'Arial,Helvetica,"Liberation Sans",sans-serif';

function measure(n) {
  const k = [n.text, n.fs, n.fw, Math.round(n.w), n.font, n.lh].join("|");
  if (cache.has(k)) return cache.get(k);
  if (!probe) {
    probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;left:-9999px;top:0;white-space:pre-wrap;overflow-wrap:break-word";
    document.body.appendChild(probe);
  }
  Object.assign(probe.style, { width: n.w + "px", fontSize: n.fs + "px", fontWeight: n.fw, lineHeight: n.lh || 1.5, fontFamily: n.font || FONT });
  probe.textContent = n.text || " ";
  const h = Math.max(Math.ceil(n.fs * (n.lh || 1.5)), probe.offsetHeight);
  if (cache.size > 2000) cache.clear();
  cache.set(k, h);
  return h;
}

export function descendants(els, id) {
  const out = [], walk = (p) => els.forEach((e) => { if (e.p === p) { out.push(e.id); walk(e.id); } });
  walk(id);
  return out;
}

export function layout(els) {
  const by = new Map(els.map((e) => [e.id, { ...e }])), kids = new Map();
  els.forEach((e) => { if (e.p && by.has(e.p)) { if (!kids.has(e.p)) kids.set(e.p, []); kids.get(e.p).push(by.get(e.id)); } });
  const place = (n, x, y, w) => {
    if (w != null) n.w = w;
    n.x = x; n.y = y;
    if (n.type === "text") n.h = measure(n);
    else if (n.type === "frame") {
      const ch = kids.get(n.id) || [], pad = n.pad || 0, gap = n.gap ?? 0, row = n.dir === "row";
      let cx = x + pad, cy = y + pad, cross = 0;
      for (const c of ch) {
        if (row) { place(c, cx, y + pad); cx += c.w + gap; cross = Math.max(cross, c.h); }
        else {
          place(c, x + pad, cy, n.w - 2 * pad);
          if (c.type !== "frame") { const ny = brk(c.y, c.h + (c.type === "text" && c.fw >= 600 ? 36 : 0)); if (ny !== c.y) place(c, x + pad, ny, n.w - 2 * pad); }
          cy = c.y + c.h + gap;
        }
      }
      n.h = ch.length ? (row ? cross + 2 * pad : cy - gap - y + pad) : 44; // empty frames stay droppable
    }
  };
  els.forEach((e) => { if (!e.p || !by.has(e.p)) place(by.get(e.id), e.x, e.y); });
  return els.map((e) => by.get(e.id));
}
