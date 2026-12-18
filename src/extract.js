/* Canvas -> resume data (so the ATS engine can score ANY resume built or imported here),
   plus the edits Tailor to job makes back onto the canvas. */
import Engine from "./engine.js";
import { descendants } from "./layout.js";

const KINDS = [["summary", /summary|profile|objective|about/i], ["experience", /experience|employment|internship|work history/i], ["projects", /project/i],
  ["skills", /skill|technolog|tools|stack/i], ["education", /education|academic|qualification/i], ["certs", /certif|achievement|award|honou?r|course|training|proud/i]];
export const kindOf = (name = "") => (KINDS.find(([, r]) => r.test(name)) || [])[0] || "other";
const BUL = /^[•●▪■◦∙·*–—-]\s*/;
const MON = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+|\\d{1,2}\\/";
const PERIOD = new RegExp(`(?:${MON})?(?:19|20)\\d{2}(?:\\s*[–—-]\\s*(?:(?:${MON})?(?:19|20)\\d{2}|present|now|current))?`, "i");
const DEG = /diploma|bachelor|master|\bb\.?\s?(?:sc|a|e|tech|com|ca|des)\b|\bm\.?\s?(?:sc|a|e|tech|com|ca|ba|des)\b|\b(?:bca|mca|bba|mba|bsc|msc|phd|ssc|hsc|puc)\b|degree|certificate|associate/i;
const CONTACT = /@|\+?\d[\d\s-]{8,}\d/;
const dateOnly = (l) => PERIOD.test(l) && l.replace(PERIOD, "").replace(/[|,\s–—:-]|expected|graduation|present/gi, "").length < 4;
const isBullet = (t) => t.split("\n").every((l) => BUL.test(l.trim()));

function entries(body) {
  const out = []; let cur = null;
  for (const t of body) {
    const s = t.text.trim(); if (!s) continue;
    if (isBullet(s)) { if (!cur) out.push((cur = { head: "", bullets: [] })); cur.bullets.push(s); }
    else if (cur && cur.head && !cur.bullets.length && !cur.head.includes("\n")) cur.head += "\n" + s; // "Role" then "Company | place | dates"
    else out.push((cur = { head: s, bullets: [] }));
  }
  return out;
}

export function toResume(view) {
  const kids = (id) => view.filter((e) => e.p === id), texts = (id) => kids(id).filter((e) => e.type === "text");
  const root = view.find((e) => e.type === "frame" && !e.p && e.name === "Page") || view.find((e) => e.type === "frame" && !e.p);
  const r = Engine.emptyResume(); r.experiences = []; r.projects = []; r.education = [];
  const header = root && kids(root.id).find((e) => e.type === "frame" && /header/i.test(e.name));
  const free = view.filter((e) => e.type === "text" && !e.p).sort((a, b) => a.y - b.y || a.x - b.x);
  const hdr = header ? texts(header.id) : (root ? texts(root.id) : free).slice(0, 3);
  const looseContact = root ? texts(root.id).filter((t) => CONTACT.test(t.text) && t.text.length < 160) : [];
  const htext = [...hdr, ...looseContact.filter((t) => !hdr.includes(t))].map((t) => t.text).join("  |  ");
  r.fullName = hdr[0] ? hdr[0].text.trim() : "";
  if (hdr[1] && !/@|\d{6,}/.test(hdr[1].text)) r.headline = hdr[1].text.trim();
  r.email = (htext.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [""])[0];
  r.phone = (htext.match(/\+?\d[\d\s().-]{8,}\d/) || [""])[0].trim();
  r.links = (htext.match(/(?:https?:\/\/)?(?:www\.)?(?:github|linkedin|gitlab|behance|medium)\.[\w./-]+|[\w-]+\.(?:dev|io|me)\/?\S*/gi) || []).join(" | ");
  const seg = htext.split(/\s*[|•·]\s*|\s{3,}/).map((x) => x.trim().replace(/^(phone|mobile|tel|email|e-mail|location|address|linkedin|github)\s*:\s*/i, "")).filter((x) => x && !x.includes("@") && !/\d{6,}/.test(x) && x !== r.headline && x !== r.fullName && !/github|linkedin|\.dev|\.io/i.test(x));
  r.location = seg.length ? seg[seg.length - 1].slice(0, 80) : "";
  const extra = [];
  for (const f of view.filter((e) => e.type === "frame")) {
    const ts = texts(f.id); if (!ts.length) continue;
    const kind = kindOf(f.name), body = ts.slice(1);
    if (kind === "summary") r.summary += (r.summary ? " " : "") + body.map((t) => t.text).join(" ");
    else if (kind === "skills") r.skills += (r.skills ? ", " : "") + body.flatMap((t) => t.text.split("\n")).map((l) => l.replace(BUL, "").replace(/^[^:,]{2,40}:\s*/, "").replace(/\([^)]*\)/g, "").replace(/\s*\|\s*/g, ", ").trim()).filter(Boolean).join(", ");
    else if (kind === "experience") entries(body).forEach((e) => {
      const L = e.head.split("\n").map((x) => x.trim()).filter(Boolean), rest = L.filter((l) => !dateOnly(l)), period = (L.join(" | ").match(PERIOD) || [""])[0];
      let role = "", org = "";
      if (rest.length > 1) { role = rest[0].split(/\s+[|—–@]\s+/)[0]; org = rest[1].split(/\s*\|\s*/)[0].replace(PERIOD, "").trim(); }
      else { const [r1, ...o] = (rest[0] || "").split(/,\s*|\s+[—–@|]\s+| at /); role = r1 || ""; org = o.join(", "); }
      r.experiences.push({ role, org, period, bullets: e.bullets.join("\n") });
    });
    else if (kind === "projects") entries(body).forEach((e) => { const [name, ...tech] = e.head.split("\n")[0].split(/\s+[—–|]\s+/); r.projects.push({ name: name || "", tech: tech.join(", "), bullets: e.bullets.join("\n") }); });
    else if (kind === "education") entries(body).forEach((e) => {
      const year = (e.head.match(PERIOD) || [""])[0], segs = e.head.split("\n").flatMap((l) => l.split(/\s*\|\s*/)).map((x) => x.trim()).filter((x) => x && !dateOnly(x));
      if (segs.length > 1) {
        const deg = segs.find((x) => DEG.test(x)) || segs[0], at = deg.search(/\b(bachelor|master)\b/i); // drop a city glued before "Bachelor of ..."
        r.education.push({ degree: at > 0 ? deg.slice(at) : deg, school: segs.find((x) => x !== deg) || "", year });
      } else { const [degree, ...sc] = (segs[0] || "").split(/,\s*/); r.education.push({ degree: degree || "", school: sc.join(", "), year }); }
    });
    else if (kind === "certs" || kind === "other") body.forEach((t) => extra.push(t.text));
  }
  if (!r.summary && root) r.summary = texts(root.id).filter((t) => !looseContact.includes(t)).map((t) => t.text).join(" "); // a loose paragraph under the page is the summary
  r.certifications = extra.join("\n");
  return r;
}

/* ---------- edits made on the canvas ---------- */
const HEAD = { fs: 14, fw: 700, color: "#0E7C86", align: "left" }, BODY = { fs: 12, fw: 400, color: "#1c2430", align: "left" };
const T = (id, p, text, st) => ({ id, type: "text", p, x: 0, y: 0, w: 100, h: 20, text, ...st });
const rootOf = (els) => els.find((e) => e.type === "frame" && !e.p && e.name === "Page") || els.find((e) => e.type === "frame" && !e.p);
const section = (els, kind) => els.find((e) => e.type === "frame" && kindOf(e.name) === kind && els.some((x) => x.p === e.id && x.type === "text"));
const patchText = (els, id, text) => els.map((e) => (e.id === id ? { ...e, text } : e));

export function addSkillOp(els, skill, nid) {
  const sec = section(els, "skills");
  if (sec) {
    const body = els.filter((e) => e.p === sec.id && e.type === "text")[1];
    if (body && body.text.toLowerCase().split(/\s*,\s*/).includes(skill.toLowerCase())) return els; // already there
    if (body) return patchText(els, body.id, body.text.replace(/[\s,]+$/, "") + ", " + skill);
    return [...els, T(nid(), sec.id, skill, BODY)];
  }
  const parent = els.find((e) => e.type === "frame" && /sidebar/i.test(e.name)) || rootOf(els), f = { id: nid(), type: "frame", name: "Skills", p: parent && parent.id, x: 60, y: 60, w: 240, h: 0, dir: "col", gap: 6, pad: 0 };
  return [...els, f, T(nid(), f.id, "Skills", HEAD), T(nid(), f.id, skill, BODY)];
}

/* Takes a skill back out of the Skills section (the reverse of addSkillOp). Skills that are only mentioned in bullets are left alone. */
export function removeSkillOp(els, id) {
  const sec = section(els, "skills");
  const body = sec && els.filter((e) => e.p === sec.id && e.type === "text")[1];
  if (!body) return els;
  const kept = body.text.split(/\s*,\s*/).filter((x) => x.trim() && !Engine.extractListedSkills(x).has(id));
  return patchText(els, body.id, kept.join(", "));
}

export function setSummaryOp(els, text, nid) {
  const sec = section(els, "summary"), root = rootOf(els);
  const body = sec ? els.filter((e) => e.p === sec.id && e.type === "text")[1] : root && els.find((e) => e.type === "text" && e.p === root.id);
  if (body) return patchText(els, body.id, text);
  const f = { id: nid(), type: "frame", name: "Summary", p: root && root.id, x: 60, y: 60, w: 400, h: 0, dir: "col", gap: 6, pad: 0 }, add = [f, T(nid(), f.id, "Summary", HEAD), T(nid(), f.id, text, BODY)];
  const header = root && els.find((e) => e.type === "frame" && e.p === root.id && /header/i.test(e.name));
  if (!header) return [...els, ...add];
  const skip = new Set([header.id, ...descendants(els, header.id)]); let at = els.indexOf(header);
  while (at + 1 < els.length && skip.has(els[at + 1].id)) at++;
  return [...els.slice(0, at + 1), ...add, ...els.slice(at + 1)];
}

const join = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "");
/* A short summary written only from facts already in the resume, aimed at the posting. */
export function suggestSummary(resume, jd, match) {
  const labelled = (jd || "").match(/\b(?:job\s*title|position|designation)\s*[:\-–]\s*([^\n,.(|]{3,60})/i), first = (jd || "").split("\n").map((x) => x.trim()).find(Boolean) || "";
  const jdTitle = labelled ? labelled[1].trim() : first.length <= 60 && !/[.:]$/.test(first) && first.split(/\s+/).length <= 7 && !/\b(if|i use|pasted)\b/i.test(first) ? first.replace(/,.*$/, "") : null;
  const own = (resume.headline || "").split(/\s+[—–|-]\s+|\s*\|\s*/)[0].trim(), named = /^target role$/i.test(own) ? "" : own;
  // the posting's own job title wins over our guess of the role; a resume with no headline of its own is described as a candidate for it
  const title = named || (jdTitle ? jdTitle + " candidate" : match && match.looksLike ? match.looksLike.title : "Candidate");
  const all = [...new Set([...(match ? match.matchedSkills : []), ...Engine.extractListedSkills(resume.skills)])];
  const hard = all.filter((x) => !Engine.isSoftSkill(x)).map(Engine.prettySkill), soft = all.filter((x) => Engine.isSoftSkill(x)).map(Engine.prettySkill);
  const bullets = [...resume.experiences, ...resume.projects].flatMap((x) => Engine.parseBullets(x.bullets)).filter((b) => /\d/.test(b));
  const weight = (b) => (/%/.test(b) ? 2 : 0) + (b.match(/\d+/g) || []).length, clean = (b) => b.replace(BUL, "").replace(/[.\s]+$/, "") + ".";
  const best = bullets.sort((a, b) => weight(b) - weight(a)).slice(0, 2).map(clean).filter((b) => b.split(/\s+/).length <= 24);
  const exp = resume.experiences.find((e) => (e.role || "").trim()), proj = resume.projects.map((x) => (x.name || "").trim()).filter(Boolean).slice(0, 2);
  const edu = resume.education.find((e) => (e.degree || "").trim());
  // pieces in priority order; each is only made from what the resume already says
  const parts = [
    { k: 1, at: 0, t: hard.length ? `${title} with hands-on experience in ${join(hard.slice(0, 6))}.` : `${title}.` },
    { k: 4, at: 4, t: named && jdTitle ? `Seeking a ${jdTitle} role.` : !named && !jdTitle && match && match.looksLike ? `Interested in ${match.looksLike.title} roles.` : "" },
    { k: 2, at: 3, t: best[0] || "" },
    { k: 3, at: 1, t: exp ? `Experience as ${exp.role.trim()}${(exp.org || "").trim() ? " at " + exp.org.trim() : ""}.` : proj.length ? `Built projects including ${join(proj)}.` : "" },
    { k: 5, at: 2, t: edu ? `Holds a ${edu.degree.trim()}${(edu.school || "").trim() ? " from " + edu.school.trim() : ""}.` : "" },
    { k: 6, at: 5, t: soft.length ? `Strengths include ${join(soft.slice(0, 3)).toLowerCase()}.` : "" },
    { k: 7, at: 3.5, t: best[1] || "" },
  ].filter((p) => p.t);
  // keep it near 55 words (ATS tools like 25–60): add pieces by priority until full, then write them in reading order
  const picked = []; let words = 0;
  for (const p of [...parts].sort((a, b) => a.k - b.k)) { const n = p.t.split(/\s+/).length; if (!picked.length || words + n <= 58) { picked.push(p); words += n; } }
  return picked.sort((a, b) => a.at - b.at).map((p) => p.t).join(" ");
}

/* The role a resume says it is aiming for (headline first, then summary), if it names one of the known roles. */
const ROLE_WORDS = { frontend: /front[- ]?end/i, fullstack: /full[- ]?stack/i, backend: /back[- ]?end|java developer|api developer|python developer|php developer|net developer|software (engineer|developer)|\bsde\b|application developer|programmer/i,
  data: /data analy|analytics|business intelligence|\bbi (analyst|developer)/i, ml: /machine learning|\bml\b engineer|\bai\b engineer|artificial intelligence/i };
// roles for the rest of the job market: each lists the job titles that name it (see industries.js)
for (const r of Engine.listRoles()) if (r.match && !ROLE_WORDS[r.id]) ROLE_WORDS[r.id] = new RegExp("\\b(?:" + r.match + ")", "i");
export function statedRole(resume) {
  for (const text of [resume.headline || "", resume.summary || ""]) {
    let best = null;
    for (const [id, re] of Object.entries(ROLE_WORDS)) { const m = text.search(re); if (m >= 0 && (!best || m < best.at)) best = { id, at: m }; }
    if (best) return best.id;
  }
  return null;
}
