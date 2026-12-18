// Styled hover hints. Any element with a title="" gets an instant tooltip that follows the light/dark theme.
export function initTooltips() {
  if (matchMedia("(hover: none)").matches) return; // touch screens fake a hover on tap, which left tips stuck on screen
  const tip = document.createElement("div");
  tip.id = "rb-tip";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);

  let cur = null, timer = 0;

  const restore = () => {
    clearTimeout(timer);
    tip.classList.remove("show");
    if (cur) {
      if (cur.dataset.tip && !cur.hasAttribute("title")) cur.setAttribute("title", cur.dataset.tip);
      delete cur.dataset.tip;
      cur = null;
    }
  };

  const place = (el) => {
    const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect(), m = 8;
    let left = r.left + r.width / 2 - t.width / 2;
    left = Math.max(m, Math.min(left, innerWidth - t.width - m));
    let top = r.bottom + 8;
    if (top + t.height > innerHeight - m) top = r.top - t.height - 8;
    tip.style.left = left + "px";
    tip.style.top = Math.max(m, top) + "px";
  };

  document.addEventListener("mouseover", (e) => {
    const el = e.target instanceof Element ? e.target.closest("[title]") : null;
    if (!el || el === cur) return;
    restore();
    const text = el.getAttribute("title");
    if (!text) return;
    cur = el;
    el.dataset.tip = text;
    el.removeAttribute("title"); // stops the slow native tooltip
    el.setAttribute("aria-label", el.getAttribute("aria-label") || text);
    timer = setTimeout(() => {
      tip.textContent = text;
      tip.classList.add("show");
      place(el);
    }, 120);
  });

  document.addEventListener("mouseout", (e) => {
    if (cur && !cur.contains(e.relatedTarget)) restore();
  });
  document.addEventListener("pointerdown", restore, true);
  document.addEventListener("scroll", restore, true);
  window.addEventListener("blur", restore);
}
