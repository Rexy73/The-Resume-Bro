// Starter resume built from nested auto-layout sections on an A4 page (794 x 1123 px).
let n = 0;
const id = () => "s" + n++;
const T = (p, text, fs = 12, fw = 400, color = "#1c2430", o = {}) => ({ id: id(), type: "text", p, x: 0, y: 0, w: 100, h: 20, text, fs, fw, color, align: "left", ...o });
const R = (p, h, bg) => ({ id: id(), type: "rect", p, x: 0, y: 0, w: 100, h, bg });
const F = (name, p, o = {}) => ({ id: id(), type: "frame", name, p, x: 0, y: 0, w: 100, h: 0, dir: "col", gap: 6, pad: 0, ...o });
const TEAL = "#0E7C86", NAVY = "#0F2A3D";

export const SAMPLE = (() => {
  const out = [], add = (...a) => { out.push(...a); return a[0]; };
  const page = add(F("Page", undefined, { x: 48, y: 44, w: 698, gap: 16 }));
  const header = add(F("Header", page.id, { gap: 4 }));
  add(T(header.id, "Aarav Sharma", 30, 700, NAVY, { font: "Georgia, serif" }),
    T(header.id, "Frontend Developer — React, JavaScript, UI", 14, 600, TEAL),
    T(header.id, "aarav.sharma@email.com    +91 98765 43210    Bengaluru, India", 11.5, 400, "#4a5565"),
    R(header.id, 2, NAVY));
  add(T(page.id, "BCA graduate who builds fast, accessible web interfaces. Four shipped React projects, a 94 Lighthouse score, and a bias for clean component design."));
  const cols = add(F("Columns", page.id, { dir: "row", gap: 28 }));
  const left = add(F("Main column", cols.id, { w: 470, gap: 18 }));
  const right = add(F("Sidebar", cols.id, { w: 200, gap: 18 }));
  const sec = (parent, title, ...items) => { const f = add(F(title, parent.id)); add(T(f.id, title, 14, 700, TEAL)); items.forEach(([t, ...r]) => add(T(f.id, t, ...r))); };
  sec(left, "Experience", ["Frontend Web Intern, TechNova Solutions", 13, 600],
    ["•  Built 6 reusable React components, cutting page build time by 30%.\n•  Raised Lighthouse performance from 72 to 94 by tuning CSS and images."],
    ["Web Volunteer, College Tech Club", 13, 600], ["•  Maintained the club website and ran weekly workshops."]);
  sec(left, "Projects", ["Student Analytics Dashboard — React, REST API", 13, 600], ["•  Designed a dashboard tracking attendance for 200+ students."],
    ["Weather Now — JavaScript, OpenWeather API", 13, 600], ["•  Shipped a responsive forecast app used by 300+ people."]);
  sec(right, "Skills", ["HTML, CSS, JavaScript\nReact, TypeScript\nTailwind, Git\nREST APIs\nResponsive design", 12, 400, "#1c2430", { lh: 1.8 }]);
  sec(right, "Education", ["BCA, Bangalore University\n2023 – 2026"]);
  sec(right, "Certifications", ["Meta Front-End Developer (Coursera)"]);
  return out;
})();
