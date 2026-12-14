/* Starter templates: ready-made section structures (same sections the score and Tailor to job read).
   Placeholder text says what to write, so a new resume is scoreable as soon as it is filled in. */
import { SAMPLE } from "./sample.js";

let n = 0;
const id = () => "t" + n++ + Math.random().toString(36).slice(2, 6);
const T = (p, text, o = {}) => ({ id: id(), type: "text", p, x: 0, y: 0, w: 100, h: 20, text, fs: 12, fw: 400, color: "#1c2430", align: "left", ...o });
const R = (p, h, bg) => ({ id: id(), type: "rect", p, x: 0, y: 0, w: 100, h, bg });
const F = (name, p, o = {}) => ({ id: id(), type: "frame", name, p, x: 0, y: 0, w: 100, h: 0, dir: "col", gap: 6, pad: 0, ...o });
const TEAL = "#0E7C86", NAVY = "#0F2A3D";

function build({ body, s = 1, accent = TEAL, sideFirst = false }) { // body: "none" | "single" | "double"; s scales type and spacing (compact)
  const out = [], add = (...a) => { out.push(...a); return a[0]; }, fs = (v) => Math.round(v * s * 2) / 2, gap = (v) => Math.round(v * s);
  const page = add(F("Page", undefined, { x: 48, y: 44, w: 698, gap: gap(16) })), head = add(F("Header", page.id, { gap: 4 }));
  add(T(head.id, "Your Name", { fs: fs(30), fw: 700, color: NAVY, font: "Georgia, serif" }), T(head.id, "Target role — your key skills", { fs: fs(14), fw: 600, color: accent }),
    T(head.id, "you@email.com    +00 00000 00000    City, Country    github.com/yourname", { fs: fs(11.5), color: "#4a5565" }), R(head.id, 2, NAVY));
  if (body === "none") return out;
  const sec = (parent, title, ...items) => { const f = add(F(title, parent.id, { gap: gap(6) })); add(T(f.id, title, { fs: fs(14), fw: 700, color: accent })); items.forEach(([t, o]) => add(T(f.id, t, { fs: fs(12), ...o }))); };
  const role = (t) => [t, { fw: 600, fs: fs(13) }];
  const bullets = "•  Start with a strong verb and say what you did.\n•  Add a number: how many, how much, how fast.";
  const exp = (p) => sec(p, "Experience", role("Role Title, Company Name\nMonth Year – Month Year"), [bullets], role("Earlier Role, Company Name\nMonth Year – Month Year"), ["•  One achievement with a measurable result."]);
  const proj = (p) => sec(p, "Projects", role("Project Name — Tech, Tools"), ["•  What you built, and the result it had."]);
  const edu = (p) => sec(p, "Education", ["Degree, Institution\nYear – Year"]);
  const skills = (p) => sec(p, "Skills", ["Skill, Skill, Skill, Skill, Skill"]);
  const certs = (p) => sec(p, "Certifications", ["Certification or achievement"]);
  sec(page, "Summary", ["Two or three lines: who you are, your main skills, and the role you want."]);
  if (body === "single") [exp, proj, edu, skills, certs].forEach((f) => f(page));
  else {
    const cols = add(F("Columns", page.id, { dir: "row", gap: 28 })); let main, side;
    if (sideFirst) { side = add(F("Sidebar", cols.id, { w: 200, gap: gap(18) })); main = add(F("Main column", cols.id, { w: 470, gap: gap(18) })); }
    else { main = add(F("Main column", cols.id, { w: 470, gap: gap(18) })); side = add(F("Sidebar", cols.id, { w: 200, gap: gap(18) })); }
    [exp, proj].forEach((f) => f(main)); [skills, edu, certs].forEach((f) => f(side));
  }
  return out;
}

export const TEMPLATES = [
  { id: "blank", name: "Blank", desc: "Just your name and contact line. Build everything else yourself.", make: () => build({ body: "none" }) },
  { id: "classic", name: "Classic", desc: "One column in the standard order. The safest choice for applicant tracking systems.", make: () => build({ body: "single" }) },
  { id: "modern", name: "Modern two-column", desc: "Experience and projects on the left, skills and education in a sidebar.", make: () => build({ body: "double" }) },
  { id: "compact", name: "Compact", desc: "Classic layout with tighter type and spacing, for fitting more on one page.", make: () => build({ body: "single", s: 0.92 }) },
  { id: "minimal", name: "Minimal", desc: "Quiet black-and-white single column with no colour accents. Prints well anywhere.", make: () => build({ body: "single", accent: "#222222" }) },
  { id: "sidebar", name: "Sidebar left", desc: "Skills, education and certifications on the left; experience and projects on the right.", make: () => build({ body: "double", sideFirst: true }) },
  { id: "example", name: "Example resume", desc: "A filled-in sample to explore the editor, score and Tailor to job.", make: () => JSON.parse(JSON.stringify(SAMPLE)) },
];
export const make = (tid) => TEMPLATES.find((t) => t.id === tid).make();
