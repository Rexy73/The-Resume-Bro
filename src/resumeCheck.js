/* Decides whether an imported file looks like a resume. The Resume Bro only imports resumes, so reports,
   assignments, papers and books are turned away before they reach the editor.
   Pure function: takes the imported elements, returns { ok, reason }. */
const HEAD = /^(?:professional |work |technical |core |key )?(?:summary|profile|objective|career objective|about me|experience|work experience|employment(?: history)?|internships?|projects?|academic projects?|education|academics|skills|technical skills|certifications?|achievements?|awards?|languages|interests|publications|volunteer(?:ing)?(?: experience)?|references|training|strengths|extracurricular(?:s| activities)?)$/i;
const REPORT = /\b(table of contents|list of figures|list of tables|abstract|acknowledge?ments?|declaration|bibliography|chapter \d+|problem statement|literature review|methodology|aim and objectives|conclusion and future scope|introduction|certificate)\b/i;
const CONTACT = /@[\w.-]+\.\w+|\+?\d[\d\s().-]{8,}\d|linkedin\.com|github\.com/i;
export const MAX_WORDS = 1600;

export function checkResume(els, { scanned = false } = {}) {
  const lines = els.filter((e) => e.type === "text" && e.text).flatMap((e) => String(e.text).split(/\n+/)).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const words = lines.join(" ").split(" ").filter(Boolean).length;
  const strip = (s) => s.replace(/[:\u2013\u2014-]+$/g, "").replace(/^\d+(\.\d+)*\.?\s*/, "").trim();
  const sections = new Set(lines.filter((l) => l.length <= 40 && HEAD.test(strip(l))).map((l) => strip(l).toLowerCase())).size;
  const reportHits = new Set(lines.filter((l) => l.length <= 60).map((l) => (l.match(REPORT) || [])[0]).filter(Boolean).map((s) => s.toLowerCase())).size;
  const contents = lines.filter((l) => /^\d+(\.\d+)*\.?\s+.{3,}\s\d{1,3}$/.test(l)).length; // lines like "2.1 Primary Project Aim 4"
  const contact = lines.some((l) => CONTACT.test(l));
  const no = (reason) => ({ ok: false, reason });

  if (words > MAX_WORDS) return no(`It has about ${words.toLocaleString()} words, far more than a resume.`);
  if (contents >= 4 || reportHits >= 2) return no("It looks like a report or assignment (table of contents, chapters or similar), not a resume.");
  if (scanned) return { ok: true }; // OCR text is noisy, so only the checks above apply to scans and photos
  if (sections === 0 && !contact) return no("It has no resume sections (Experience, Education, Skills…) and no contact details.");
  if (sections < 2 && words > 400) return no("It is long text without the usual resume sections (Experience, Education, Skills…).");
  return { ok: true };
}
