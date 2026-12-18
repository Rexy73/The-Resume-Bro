/*!
 * The Resume Bro — analysis engine (runs in the browser AND in Node).
 * Zero dependencies. Exposes `ResumeEngine` (browser global / CommonJS export).
 *
 * Contents
 *   1. Resume schema helpers (normalize / empty / sample / plain-text)
 *   2. Skill vocabulary + phrase-aware skill extraction
 *   3. Role profiles + "in-demand" skill weights
 *   4. ML role predictor (TF-IDF + cosine similarity, blended with skill coverage)
 *   5. ATS scorer (100 points) + suggestions + bullet doctor
 *   6. Job-description matcher
 */
import { SKILLS as X_SKILLS, SOFT_SKILLS as X_SOFT, ROLES as X_ROLES, PRETTY_EXTRA } from "./industries.js";

export default (function (factory) { return factory(); })(function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * 1. Schema helpers
   * ------------------------------------------------------------------ */
  const LIMITS = {
    short: 200, medium: 400, summary: 1500, skills: 1200, bullets: 3000,
    certs: 1500, jd: 12000, maxExperiences: 10, maxProjects: 10, maxEducation: 6,
  };

  const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

  function str(v, max) {
    if (typeof v === "number" && Number.isFinite(v)) v = String(v);
    if (typeof v !== "string") return "";
    return v.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "").slice(0, max);
  }

  function emptyResume() {
    return {
      fullName: "", headline: "", email: "", phone: "", location: "", links: "",
      summary: "", skills: "",
      experiences: [{ role: "", org: "", period: "", bullets: "" }],
      projects: [{ name: "", tech: "", bullets: "" }],
      education: [{ degree: "", school: "", year: "" }],
      certifications: "",
    };
  }

  function mapList(value, max, mapper, fallback) {
    if (!Array.isArray(value)) return fallback;
    return value.slice(0, max).filter((x) => x && typeof x === "object").map(mapper);
  }

  /** Whitelist + clamp any untrusted input into a valid resume object. */
  function normalizeResume(input) {
    const base = emptyResume();
    if (!input || typeof input !== "object") return base;
    return {
      fullName: str(input.fullName, LIMITS.short),
      headline: str(input.headline, LIMITS.medium),
      email: str(input.email, LIMITS.short),
      phone: str(input.phone, 40),
      location: str(input.location, LIMITS.short),
      links: str(input.links, LIMITS.medium),
      summary: str(input.summary, LIMITS.summary),
      skills: str(input.skills, LIMITS.skills),
      experiences: mapList(input.experiences, LIMITS.maxExperiences, (e) => ({
        role: str(e.role, LIMITS.short), org: str(e.org, LIMITS.short),
        period: str(e.period, 60), bullets: str(e.bullets, LIMITS.bullets),
      }), base.experiences),
      projects: mapList(input.projects, LIMITS.maxProjects, (p) => ({
        name: str(p.name, LIMITS.short), tech: str(p.tech, LIMITS.medium),
        bullets: str(p.bullets, LIMITS.bullets),
      }), base.projects),
      education: mapList(input.education, LIMITS.maxEducation, (e) => ({
        degree: str(e.degree, LIMITS.short), school: str(e.school, LIMITS.short),
        year: str(e.year, 40),
      }), base.education),
      certifications: str(input.certifications, LIMITS.certs),
    };
  }

  function sampleResume() {
    return {
      fullName: "Aarav Sharma",
      headline: "Frontend & Web Developer | React, JavaScript & UI",
      email: "aarav.sharma@email.com",
      phone: "+91 98765 43210",
      location: "Bengaluru, India",
      links: "github.com/aaravsharma | linkedin.com/in/aaravsharma",
      summary:
        "Computer Applications graduate skilled in HTML, CSS, JavaScript, and React. Built 4+ responsive web applications with clean UI architecture and fast load performance, seeking a Frontend Developer role.",
      skills: "HTML, CSS, JavaScript, React, TypeScript, Tailwind, Git, REST API, Responsive Design",
      experiences: [{
        role: "Frontend Web Intern", org: "TechNova Solutions", period: "Jan 2026 – Apr 2026",
        bullets:
          "Developed 6 reusable React UI components, cutting page build time by 30%.\nOptimized CSS layouts and image assets, improving Lighthouse performance score from 72 to 94.",
      }],
      projects: [
        {
          name: "The Resume Bro — Live ATS & ML Resume Builder",
          tech: "HTML, CSS, JavaScript, TF-IDF ML",
          bullets:
            "Built a split-screen resume editor with an in-browser TF-IDF classifier that predicts the top 3 job roles.\nImplemented print stylesheets for clean one-page A4 PDF exports used by 50+ test users.",
        },
        {
          name: "Student Performance Analytics Dashboard",
          tech: "React, JavaScript, REST API",
          bullets: "Designed an interactive dashboard tracking attendance and exam metrics for 200+ students.",
        },
      ],
      education: [{ degree: "Bachelor of Computer Applications (BCA)", school: "Bangalore University", year: "2023 – 2026" }],
      certifications: "Meta Front-End Developer Certificate (Coursera)\nJavaScript Algorithms & Data Structures (freeCodeCamp)",
    };
  }

  function parseBullets(text) {
    return String(text || "")
      .split("\n")
      .map((l) => l.replace(/^\s*[-•*▪●·–]+\s*/, "").trim())
      .filter(Boolean);
  }

  function wordCount(text) {
    return String(text || "").trim().split(/\s+/).filter(Boolean).length;
  }

  /** Flatten every free-text field of a resume into one string. */
  function resumeToText(d) {
    return [
      d.headline, d.summary, d.skills, d.certifications,
      ...(d.experiences || []).map((e) => `${e.role} ${e.org} ${e.bullets}`),
      ...(d.projects || []).map((p) => `${p.name} ${p.tech} ${p.bullets}`),
      ...(d.education || []).map((e) => `${e.degree} ${e.school}`),
    ].join("\n");
  }

  /** ATS-friendly plain-text rendering (for .txt download / copy-paste forms). */
  function toPlainText(d) {
    const out = [];
    const line = (s) => s && out.push(s);
    line((d.fullName || "").toUpperCase());
    line(d.headline);
    line([d.email, d.phone, d.location, d.links].filter(Boolean).join(" | "));
    const section = (title, body) => { if (body && body.trim()) { out.push("", title, "-".repeat(title.length), body); } };
    section("SUMMARY", d.summary);
    section("TECHNICAL SKILLS", d.skills);
    const exp = (d.experiences || []).filter((e) => e.role || e.org || e.bullets).map((e) =>
      [`${e.role}${e.org ? " — " + e.org : ""}${e.period ? " (" + e.period + ")" : ""}`,
        ...parseBullets(e.bullets).map((b) => "  * " + b)].join("\n"));
    section("EXPERIENCE", exp.join("\n\n"));
    const proj = (d.projects || []).filter((p) => p.name || p.bullets).map((p) =>
      [`${p.name}${p.tech ? " [" + p.tech + "]" : ""}`, ...parseBullets(p.bullets).map((b) => "  * " + b)].join("\n"));
    section("PROJECTS", proj.join("\n\n"));
    const edu = (d.education || []).filter((e) => e.degree || e.school).map((e) =>
      `${e.degree}${e.school ? " — " + e.school : ""}${e.year ? " (" + e.year + ")" : ""}`);
    section("EDUCATION", edu.join("\n"));
    section("CERTIFICATIONS", parseBullets(d.certifications).map((c) => "  * " + c).join("\n"));
    return out.join("\n").trim() + "\n";
  }

  /* ------------------------------------------------------------------ *
   * 2. Skill vocabulary (phrase-aware, alias-aware)
   * ------------------------------------------------------------------ */
  // [canonical id, [aliases], exactOnly?]  exactOnly = only match as a whole item in the skills list
  const SKILL_DEFS = [
    ["html", ["html5"]], ["css", ["css3"]],
    ["javascript", ["js", "es6", "ecmascript", "vanilla js"]], ["typescript", ["ts"]],
    ["react", ["reactjs", "react.js", "react js"]], ["redux", ["redux toolkit"]],
    ["nextjs", ["next.js", "next js"]], ["vue", ["vuejs", "vue.js"]], ["angular", ["angularjs"]],
    ["tailwind", ["tailwindcss", "tailwind css"]], ["bootstrap", []], ["sass", ["scss"]],
    ["responsive design", ["responsive", "mobile-first", "responsive web design"]],
    ["accessibility", ["a11y", "wcag"]], ["figma", []], ["webpack", []], ["vite", []],
    ["jest", []], ["testing", ["unit testing", "unit tests", "test-driven", "tdd"]],
    ["node", ["nodejs", "node.js", "node js"]], ["express", ["expressjs", "express.js"]],
    ["rest", ["restful", "rest api", "rest apis", "restful api", "restful apis"]],
    ["graphql", []], ["api", ["apis"]],
    ["python", ["python3"]], ["java", []], ["spring", ["spring boot", "springboot"]],
    ["django", []], ["flask", []], ["fastapi", []], ["php", []],
    ["c++", ["cpp"]], ["c#", ["csharp"]], ["golang", []],
    ["sql", ["t-sql", "pl/sql"]], ["mysql", []], ["postgresql", ["postgres"]],
    ["mongodb", ["mongo", "mongoose"]], ["redis", []], ["firebase", []],
    ["docker", []], ["kubernetes", ["k8s"]], ["aws", ["amazon web services"]],
    ["azure", []], ["gcp", ["google cloud"]], ["linux", []], ["git", []], ["github", []],
    ["ci/cd", ["cicd", "github actions", "jenkins", "gitlab ci"]],
    ["microservices", []], ["authentication", ["auth", "jwt", "oauth", "oauth2"]],
    ["excel", ["ms excel", "microsoft excel", "advanced excel", "vlookup", "pivot tables"]],
    ["power bi", ["powerbi"]], ["tableau", []], ["pandas", []], ["numpy", []],
    ["matplotlib", []], ["seaborn", []], ["statistics", ["statistical analysis"]],
    ["data visualization", ["visualization", "visualisation", "dashboards", "dashboard"]],
    ["etl", []], ["data cleaning", ["data wrangling", "data cleansing"]],
    ["machine learning", ["ml"]], ["deep learning", []],
    ["scikit-learn", ["sklearn", "scikit learn"]], ["tensorflow", []], ["pytorch", []],
    ["keras", []], ["nlp", ["natural language processing"]], ["computer vision", ["opencv"]],
    ["llm", ["llms", "large language models", "langchain"]],
    ["data structures", ["dsa"]], ["algorithms", []],
    ["oop", ["object-oriented", "object oriented"]], ["agile", ["scrum"]],
    ["r", [], true],
  ];

  // skills for the rest of the job market (see industries.js); "soft" ones count for job matching but never decide a role
  const SOFT_IDS = new Set();
  const addSkillDef = (line, soft) => { const [id, ...aliases] = line.split("|"), shown = (PRETTY_EXTRA[id] || "").toLowerCase(); if (shown && shown !== id) aliases.push(shown); /* the name we display must be recognised when it is added to a resume ("Training & Development") */ SKILL_DEFS.push([id, aliases]); if (soft) SOFT_IDS.add(id); };
  X_SKILLS.forEach((l) => addSkillDef(l, false));
  X_SOFT.forEach((l) => addSkillDef(l, true));

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");

  const SKILL_ALIAS_TO_ID = new Map();
  const SKILL_MATCHERS = [];
  SKILL_DEFS.forEach(([id, aliases, exactOnly]) => {
    [id, ...aliases].forEach((t) => SKILL_ALIAS_TO_ID.set(t.toLowerCase(), id));
    if (exactOnly) return;
    const terms = [id, ...aliases].sort((a, b) => b.length - a.length).map(escapeRe);
    // boundary = not part of a bigger token (so "java" ≠ "javascript", "c" ≠ "css")
    SKILL_MATCHERS.push({ id, re: new RegExp("(^|[^a-z0-9+#])(?:" + terms.join("|") + ")(?=$|[^a-z0-9+#])", "i") });
  });

  /** Every canonical skill found anywhere in free text (Set of ids). */
  function extractSkills(text) {
    const found = new Set();
    const t = String(text || "").toLowerCase();
    if (!t.trim()) return found;
    SKILL_MATCHERS.forEach((m) => { if (m.re.test(t)) found.add(m.id); });
    return found;
  }

  /** Skills from a comma/pipe separated list — also catches exact-only ones like "R". */
  function extractListedSkills(listText) {
    const found = extractSkills(listText);
    String(listText || "").toLowerCase().split(/[,;|\n•·]+/).forEach((item) => {
      const id = SKILL_ALIAS_TO_ID.get(item.trim());
      if (id) found.add(id);
    });
    return found;
  }

  function detectSkills(data) {
    const listed = extractListedSkills(data.skills);
    const all = new Set([...listed, ...extractSkills(resumeToText(data))]);
    return { listed, all };
  }

  /* ------------------------------------------------------------------ *
   * 3. Role profiles — weights are the approximate share (%) of postings
   *    that ask for the skill. They are curated, illustrative estimates:
   *    edit them here to match the job market you target.
   * ------------------------------------------------------------------ */
  const DEMAND_NOTE =
    "Demand figures are curated, approximate estimates of how often a skill appears in postings for this role — edit them in public/js/engine.js.";

  const ROLES = [
    {
      id: "frontend", title: "Frontend Developer",
      skills: [["javascript", 95], ["html", 92], ["css", 90], ["react", 74], ["git", 60], ["typescript", 58],
        ["responsive design", 55], ["rest", 40], ["tailwind", 35], ["testing", 30], ["nextjs", 30],
        ["redux", 25], ["accessibility", 22], ["angular", 22], ["vue", 20], ["figma", 18]],
      keywords: "frontend web ui ux component browser dom state performance lighthouse layout interface design pages",
    },
    {
      id: "fullstack", title: "Full-Stack Web Developer",
      skills: [["javascript", 85], ["node", 70], ["react", 65], ["rest", 60], ["git", 65], ["sql", 55],
        ["typescript", 55], ["html", 60], ["css", 55], ["express", 45], ["mongodb", 40], ["postgresql", 35],
        ["docker", 35], ["authentication", 35], ["aws", 30], ["nextjs", 25]],
      keywords: "fullstack full-stack web application frontend backend database deployment api server client features end-to-end",
    },
    {
      id: "backend", title: "Backend / API Developer",
      skills: [["sql", 70], ["rest", 65], ["git", 60], ["python", 55], ["java", 50], ["docker", 50], ["node", 45],
        ["postgresql", 40], ["aws", 40], ["mysql", 35], ["microservices", 35], ["authentication", 35],
        ["mongodb", 30], ["redis", 30], ["spring", 30], ["ci/cd", 30], ["django", 22], ["kubernetes", 22],
        ["flask", 15], ["graphql", 15]],
      keywords: "backend server api database schema queries scalability latency security throughput service endpoints caching",
    },
    {
      id: "data", title: "Data Analyst",
      skills: [["sql", 90], ["python", 75], ["excel", 70], ["data visualization", 55], ["pandas", 50],
        ["power bi", 45], ["statistics", 45], ["tableau", 38], ["data cleaning", 30], ["numpy", 30],
        ["etl", 25], ["r", 20], ["matplotlib", 20], ["machine learning", 15]],
      keywords: "data analyst analysis reporting insights metrics kpi trends business stakeholders cleaning dataset visualization",
    },
    {
      id: "ml", title: "Machine Learning / AI Engineer",
      skills: [["python", 95], ["machine learning", 90], ["pandas", 55], ["numpy", 55], ["deep learning", 55],
        ["scikit-learn", 50], ["pytorch", 50], ["tensorflow", 45], ["statistics", 40], ["git", 40], ["nlp", 35],
        ["sql", 30], ["llm", 30], ["computer vision", 25], ["docker", 20], ["keras", 20]],
      keywords: "machine learning artificial intelligence model training classification regression clustering neural network accuracy features dataset prediction",
    },
  ];
  ROLES.forEach((r) => { r.group = "Software & Data"; });
  X_ROLES.forEach(([id, title, group, match, keywords, skills]) => ROLES.push({ id, title, group, match, keywords, skills }));
  ROLES.forEach((r) => { r.coreSkills = r.skills.map((s) => s[0]); });

  const PRETTY = {
    html: "HTML", css: "CSS", javascript: "JavaScript", typescript: "TypeScript", nextjs: "Next.js", node: "Node.js",
    rest: "REST API", sql: "SQL", aws: "AWS", gcp: "GCP", nlp: "NLP", llm: "LLMs", "ci/cd": "CI/CD", mysql: "MySQL",
    postgresql: "PostgreSQL", mongodb: "MongoDB", etl: "ETL", oop: "OOP", "power bi": "Power BI", numpy: "NumPy",
    "scikit-learn": "scikit-learn", tensorflow: "TensorFlow", pytorch: "PyTorch", api: "APIs", r: "R", php: "PHP",
    github: "GitHub", fastapi: "FastAPI", graphql: "GraphQL", redux: "Redux", "c++": "C++", "c#": "C#", golang: "Go",
  };
  /** Human-friendly display name for a canonical skill id. */
  const prettySkill = (id) => PRETTY[id] || PRETTY_EXTRA[id] || String(id).replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());

  const roleById = (id) => ROLES.find((r) => r.id === id) || ROLES[0];

  function listRoles() {
    return ROLES.map((r) => ({
      id: r.id, title: r.title, group: r.group, match: r.match || "",
      inDemand: r.skills.map(([skill, demand]) => ({ skill, demand })),
    }));
  }

  /* ------------------------------------------------------------------ *
   * 4. ML role predictor — TF-IDF + cosine similarity, blended with
   *    demand-weighted skill coverage, then softmax → confidence %.
   * ------------------------------------------------------------------ */
  const STOP_WORDS = new Set((
    "a an and are as at be by for from has have in into is it its of on or that the this to was were will with " +
    "using used use built developed created via per our your their they them you we i my me over under than then " +
    "also can could would should such more most other some any each both within across during while about after before"
  ).split(" "));

  function wordTokens(text) {
    return String(text || "").toLowerCase()
      .replace(/[^a-z0-9+#.\s-]/g, " ").split(/\s+/)
      .map((t) => t.replace(/^[.\-]+|[.\-]+$/g, ""))
      .filter((t) => t.length > 1 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));
  }

  function termFreq(tokens, extra) {
    const tf = Object.create(null);
    tokens.forEach((t) => { tf[t] = (tf[t] || 0) + 1; });
    if (extra) Object.keys(extra).forEach((t) => { tf[t] = (tf[t] || 0) + extra[t]; });
    return tf;
  }

  const roleDocs = ROLES.map((r) => {
    const extra = {};
    r.skills.forEach(([s, demand]) => { extra["s:" + s] = 1 + demand / 50; }); // popular skills weigh more
    return { role: r, tf: termFreq(wordTokens(r.keywords), extra) };
  });

  const IDF = (() => {
    const df = Object.create(null);
    roleDocs.forEach((d) => Object.keys(d.tf).forEach((t) => { df[t] = (df[t] || 0) + 1; }));
    const idf = Object.create(null);
    Object.keys(df).forEach((t) => { idf[t] = Math.log((roleDocs.length + 1) / (df[t] + 1)) + 1; });
    return idf;
  })();

  const toVector = (tf) => {
    const v = Object.create(null);
    Object.keys(tf).forEach((t) => { v[t] = tf[t] * (IDF[t] || 1); });
    return v;
  };

  function cosine(a, b) {
    let dot = 0, na = 0, nb = 0;
    for (const k in a) { na += a[k] * a[k]; if (b[k]) dot += a[k] * b[k]; }
    for (const k in b) nb += b[k] * b[k];
    return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
  }

  const roleVectors = roleDocs.map((d) => ({ role: d.role, vec: toVector(d.tf) }));

  /** Weighted share of a role's in-demand skills that are present (0..1). */
  function roleCoverage(role, skillSet) {
    let have = 0, total = 0;
    role.skills.forEach(([s, w]) => { total += w; if (skillSet.has(s)) have += w; });
    return total ? have / total : 0;
  }

  function predictFromParts(fullText, listedSkills, allSkills) {
    const extra = {};
    allSkills.forEach((s) => { extra["s:" + s] = 1.5; });
    listedSkills.forEach((s) => { extra["s:" + s] = (extra["s:" + s] || 0) + 2; });
    const tokens = wordTokens(fullText);
    const userVec = toVector(termFreq(tokens, extra));
    const signal = tokens.length > 0 || allSkills.size > 0;

    const scored = roleVectors.map(({ role, vec }) => {
      const sim = cosine(userVec, vec);
      const coverage = roleCoverage(role, allSkills);
      const matched = role.coreSkills.filter((s) => allSkills.has(s));
      const missing = role.skills.filter(([s]) => !allSkills.has(s)).slice(0, 3).map(([s]) => s);
      return { id: role.id, title: role.title, similarity: sim, coverage, blend: 0.55 * sim + 0.45 * coverage,
        matchedSkills: matched, missingSkills: missing };
    });

    const exps = scored.map((r) => Math.exp(r.blend * 7));
    const sum = exps.reduce((a, b) => a + b, 0);
    scored.forEach((r, i) => { r.confidence = signal && r.blend > 0 ? Math.round((exps[i] / sum) * 100) : 0; });
    scored.sort((a, b) => b.blend - a.blend);
    return { signal, roles: scored };
  }

  function predictRoles(data) {
    const { listed, all } = detectSkills(data);
    const text = resumeToText(data);
    const { signal, roles } = predictFromParts(text, listed, all);
    return {
      topRoles: roles.slice(0, 3),
      allRoles: roles,
      bestRole: signal && roles[0].blend > 0 ? roles[0] : null,
      detectedSkills: [...all].filter((x) => !SOFT_IDS.has(x)),
      detectedFeatureCount: new Set(wordTokens(text)).size,
    };
  }

  /* ------------------------------------------------------------------ *
   * 5. ATS scorer (100 points)
   *    Contact 15 · Summary 10 · Role skills 25 · Impact 25 · Structure 10 · Formatting 15
   * ------------------------------------------------------------------ */
  const STRONG_VERBS = [
    "Built", "Developed", "Engineered", "Optimized", "Automated", "Designed", "Implemented", "Reduced",
    "Increased", "Launched", "Integrated", "Refactored", "Streamlined", "Analyzed", "Trained",
  ];

  const VERB_SET = new Set((
    "accelerated achieved architected automated analyzed authored boosted built championed cleaned collaborated " +
    "configured consolidated containerized created cut debugged decreased delivered deployed designed developed " +
    "directed documented drove eliminated enhanced engineered established evaluated expanded extracted facilitated " +
    "generated grew identified implemented improved increased initiated integrated introduced launched led " +
    "leveraged maintained managed migrated mentored modeled monitored negotiated optimized orchestrated organized " +
    "owned partnered performed planned prototyped published reduced refactored released researched resolved " +
    "restructured reviewed scaled secured shipped simplified solved spearheaded standardized streamlined " +
    "strengthened supported tested trained transformed tuned unified upgraded validated visualized wrote"
  ).split(" "));

  const WEAK_START = new Set(["worked", "helped", "assisted", "handled", "participated", "involved", "tasked",
    "responsible", "used", "utilized", "did", "made", "was", "were", "duties"]);

  const WEAK_PHRASES = /\b(responsible for|worked on|helped (?:with|to)|assisted (?:in|with)|duties included|tasked with|involved in|participated in)\b/i;
  const FIRST_PERSON = /\b(i|my|me|myself|we|our)\b/i;
  const BUZZ = /\b(hard[- ]?working|team player|go[- ]getter|results[- ]driven|detail[- ]oriented|self[- ]motivated|passionate)\b/i;

  const firstWord = (b) => (b.split(/\s+/)[0] || "").toLowerCase().replace(/[^a-z]/g, "");
  const stripYears = (s) => s.replace(/\b(19|20)\d{2}\b/g, "");
  const hasMetric = (b) => /\d/.test(stripYears(b)) || /\b(twice|double[ds]?|triple[ds]?|half)\b/i.test(b);
  const startsStrong = (b) => {
    const w = firstWord(b);
    return VERB_SET.has(w) || (/^[a-z]{3,}ed$/.test(w) && !WEAK_START.has(w));
  };

  function collectBullets(d) {
    const items = [];
    (d.experiences || []).forEach((e, i) => parseBullets(e.bullets).forEach((text) =>
      items.push({ text, where: "Experience: " + (e.role || e.org || "#" + (i + 1)) })));
    (d.projects || []).forEach((p, i) => parseBullets(p.bullets).forEach((text) =>
      items.push({ text, where: "Project: " + (p.name || "#" + (i + 1)) })));
    return items;
  }

  function analyzeBullet(b) {
    const issues = [];
    const words = wordCount(b);
    if (!startsStrong(b)) issues.push(WEAK_START.has(firstWord(b))
      ? `Starts with a weak verb ("${b.split(/\s+/)[0]}") — try Built, Led, Optimized or Automated.`
      : "Start with a strong past-tense action verb (Built, Designed, Reduced…).");
    if (!hasMetric(b)) issues.push("Add a number: users, % improvement, time saved, size of data.");
    if (words < 6) issues.push("Too short — say what you did and the result.");
    if (words > 30) issues.push("Too long (" + words + " words) — aim for 12–25 so it scans quickly.");
    if (FIRST_PERSON.test(b)) issues.push("Avoid first-person words (I, my, we) in bullets.");
    if (WEAK_PHRASES.test(b)) issues.push('Replace phrases like "responsible for / worked on" with a direct action.');
    return issues;
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const LINK_RE = /(github\.com|linkedin\.com|gitlab\.com|behance\.net|dribbble\.com|kaggle\.com|leetcode\.com|medium\.com|\.dev\b|\.io\b|\.me\b|portfolio)/i;

  const pct = (n, d) => (d ? n / d : 0);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function gradeFor(total) {
    if (total >= 85) return "Excellent";
    if (total >= 70) return "Good";
    if (total >= 50) return "Needs work";
    return "Just getting started";
  }

  const LEVEL_ORDER = { high: 0, medium: 1, low: 2, good: 3 };

  function evaluateResume(input, targetRoleId) {
    const d = normalizeResume(input);
    const role = roleById(targetRoleId || "frontend");
    const S = []; // suggestions
    const add = (level, section, text) => S.push({ level, section, text });

    /* Contact — 15 */
    let contact = 0;
    if (d.fullName.trim()) contact += 4; else add("high", "Contact", "Add your full name at the top of the resume.");
    if (EMAIL_RE.test(d.email.trim())) contact += 4;
    else add("high", "Contact", d.email.trim() ? "That email doesn't look valid — double-check it." : "Add a professional email address.");
    const phoneDigits = d.phone.replace(/\D/g, "").length;
    if (phoneDigits >= 10 && phoneDigits <= 15) contact += 3;
    else add("medium", "Contact", d.phone.trim() ? "Phone number looks incomplete (include area/country code)." : "Add a reachable phone number.");
    if (LINK_RE.test(d.links)) contact += 4;
    else if (d.links.trim()) { contact += 2; add("low", "Contact", "Prefer GitHub / LinkedIn / portfolio links so recruiters can verify your work."); }
    else add("high", "Contact", "Add your GitHub, LinkedIn or portfolio link — recruiters check these first.");

    /* Summary — 10 */
    const { listed, all } = detectSkills(d);
    let summary = 0;
    const sw = wordCount(d.summary);
    if (sw >= 20 && sw <= 60) summary += 7;
    else if (sw > 0) {
      summary += 3;
      add("medium", "Summary", sw < 20 ? `Summary is only ${sw} words — expand to 25–50 with your core stack and goal.` : `Summary is ${sw} words — trim to under 60 so it can be read in 5 seconds.`);
    } else add("high", "Summary", "Write a 2–3 line summary: who you are, your core stack, and the role you want.");
    const summarySkills = extractSkills(d.summary);
    if (summarySkills.size >= 2) summary += 3;
    else if (sw > 0) add("low", "Summary", "Mention 2–3 of your strongest skills in the summary — ATS filters read it first.");
    if (BUZZ.test(d.summary)) { summary = Math.max(0, summary - 1); add("low", "Summary", 'Replace buzzwords ("hard-working", "team player") with proof: projects, numbers, tools.'); }
    if (FIRST_PERSON.test(d.summary)) add("low", "Summary", 'Drop first-person words ("I", "my") — resumes read stronger without them.');

    /* Role skill match — 25 (demand-weighted) */
    const coverage = roleCoverage(role, all);
    const skillsScore = Math.round(clamp(coverage / 0.65, 0, 1) * 25); // 65% weighted coverage = full marks
    const listedCount = d.skills.split(/[,;|\n]+/).map((s) => s.trim()).filter(Boolean).length;
    if (listedCount < 5) add("high", "Skills", "List at least 6–8 relevant skills, separated by commas.");
    const missingDemand = role.skills.filter(([s]) => !all.has(s)).slice(0, 4);
    if (missingDemand.length && coverage < 0.8) {
      add(coverage < 0.4 ? "high" : "medium", "Skills",
        `${role.title} postings often ask for ${missingDemand.map(([s, w]) => `${prettySkill(s)} (~${w}%)`).join(", ")}. Add the ones you genuinely know.`);
    }
    if (listedCount >= 5 && all.size > 0 && listed.size < Math.min(4, all.size)) {
      add("low", "Skills", "Some skills appear only in your bullets — also list them in Technical Skills so ATS keyword scans catch them.");
    }

    /* Impact — 25 */
    const bullets = collectBullets(d);
    const analyses = bullets.map((b) => ({ ...b, issues: analyzeBullet(b.text) }));
    let impact = 0;
    if (!bullets.length) {
      add("high", "Experience & Projects", "Add bullet points under Experience or Projects describing what you built and the result.");
    } else {
      const withNum = bullets.filter((b) => hasMetric(b.text)).length;
      const withVerb = bullets.filter((b) => startsStrong(b.text)).length;
      impact = Math.round(pct(withNum, bullets.length) * 12 + pct(withVerb, bullets.length) * 8 + clamp(bullets.length / 6, 0, 1) * 5);
      if (withNum < Math.ceil(bullets.length / 2)) add("high", "Impact", `Only ${withNum} of ${bullets.length} bullets contain a number. Quantify results (e.g. "Reduced load time by 35%").`);
      if (withVerb < Math.ceil(bullets.length * 0.75)) add("medium", "Impact", "Start every bullet with a strong action verb (Built, Optimized, Automated, Led).");
      if (bullets.length < 4) add("medium", "Impact", "Aim for 4–8 bullets in total across experience and projects.");
    }

    /* Structure — 10 */
    let structure = 0;
    const hasExp = d.experiences.some((e) => e.role.trim() || e.org.trim() || e.bullets.trim());
    const projects = d.projects.filter((p) => p.name.trim() || p.bullets.trim());
    const hasEdu = d.education.some((e) => e.degree.trim() || e.school.trim());
    if (hasExp || projects.length) structure += 4; else add("high", "Structure", "Add at least one internship or two solid projects to show hands-on skills.");
    if (hasEdu) structure += 4; else add("high", "Structure", "Add your degree, institution and graduation year under Education.");
    if (projects.length >= 2 || (hasExp && projects.length >= 1)) structure += 2;
    else if (hasExp || projects.length) add("low", "Structure", "Two or more projects (or experience + a project) make a stronger story for freshers.");
    if (!d.certifications.trim()) add("low", "Structure", "Optional: add certifications or achievements (courses, hackathons, ranks).");

    /* Formatting & readability — 15 */
    let formatting = 0;
    if (bullets.length) {
      const okLen = bullets.filter((b) => { const w = wordCount(b.text); return w >= 6 && w <= 30; }).length;
      formatting += Math.round(pct(okLen, bullets.length) * 4);
      const fp = bullets.some((b) => FIRST_PERSON.test(b.text)) || FIRST_PERSON.test(d.summary);
      if (!fp) formatting += 3; else add("medium", "Formatting", 'Remove first-person words ("I", "my", "we") — use implied-subject bullets.');
      const weak = bullets.filter((b) => WEAK_PHRASES.test(b.text) || WEAK_START.has(firstWord(b.text))).length;
      formatting += Math.round((1 - pct(weak, bullets.length)) * 3);
      if (weak) add("medium", "Formatting", `${weak} bullet(s) use weak phrasing like "worked on" / "responsible for". Replace with a direct verb.`);
      const counts = {};
      bullets.forEach((b) => { const w = firstWord(b.text); if (w) counts[w] = (counts[w] || 0) + 1; });
      const repeated = Object.keys(counts).filter((w) => counts[w] >= 3);
      if (!repeated.length) formatting += 2;
      else add("low", "Formatting", `You start ${counts[repeated[0]]} bullets with "${repeated[0]}" — vary your verbs.`);
      const longOnes = bullets.filter((b) => wordCount(b.text) > 30).length;
      if (longOnes) add("low", "Formatting", `${longOnes} bullet(s) run past 30 words — split or tighten them.`);
    }
    const dated = [...d.experiences.filter((e) => e.role.trim() || e.org.trim()).map((e) => e.period.trim()),
      ...d.education.filter((e) => e.degree.trim() || e.school.trim()).map((e) => e.year.trim())];
    if (dated.length) {
      const ok = dated.filter(Boolean).length;
      formatting += Math.round(pct(ok, dated.length) * 3);
      if (ok < dated.length) add("medium", "Formatting", "Add dates (month + year) to every role and education entry.");
    }

    const total = clamp(contact + summary + skillsScore + impact + structure + formatting, 0, 100);
    const hasAnything = (resumeToText(d).trim().length + d.fullName.length + d.email.length + d.phone.length + d.links.length) > 0;

    S.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
    if (!S.some((s) => s.level === "high" || s.level === "medium") && hasAnything) {
      S.unshift({ level: "good", section: "Overall", text: `Strong ATS-ready resume for ${role.title}. Proofread once, then export.` });
    }

    return {
      total, grade: gradeFor(total), roleId: role.id, roleTitle: role.title,
      breakdown: [
        { label: "Contact & Links", score: contact, max: 15 },
        { label: "Summary", score: summary, max: 10 },
        { label: "Role Skill Match", score: skillsScore, max: 25 },
        { label: "Impact & Metrics", score: impact, max: 25 },
        { label: "Structure", score: structure, max: 10 },
        { label: "Formatting", score: formatting, max: 15 },
      ],
      suggestions: S,
      bulletIssues: analyses.filter((b) => b.issues.length),
      inDemand: role.skills.slice(0, 12).map(([skill, demand]) => ({ skill, demand, have: all.has(skill) })),
      stats: { bullets: bullets.length, words: wordCount(resumeToText(d)), skillsDetected: all.size },
      allGood: S.length > 0 && S[0].level === "good",
    };
  }

  /* ------------------------------------------------------------------ *
   * 6. Job-description matcher
   * ------------------------------------------------------------------ */
  const JD_NOISE = new Set((
    "experience work working team teams years year role job candidate required requirements responsibilities " +
    "strong ability skills knowledge will looking join company position preferred plus including etc must " +
    "good great excellent understanding across within help build building develop development " +
    "opportunity environment related degree computer science engineering bachelor equivalent"
  ).split(" "));

  /* A real posting talks about the role, the work and what the employer wants — not just a few tool names or a pasted command. */
  const JD_SIGNALS = ["responsibilities", "responsibility", "requirements", "required", "qualifications", "qualification", "experience", "candidate", "candidates",
    "role", "position", "job", "hiring", "looking for", "skills", "proficiency", "proficient", "knowledge", "years", "degree", "bachelor", "master", "preferred",
    "team", "collaborate", "manage", "develop", "support", "ability", "responsible", "duties", "salary", "benefits", "apply", "location", "full-time", "part-time", "internship", "we are", "you will", "must", "familiarity"];
  function looksLikeJobPosting(text) {
    const t = " " + String(text).toLowerCase().replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ") + " ";
    const words = wordCount(text), hits = JD_SIGNALS.filter((w) => t.includes(" " + w + " ") || t.includes(" " + w + "s ")).length;
    if ([...extractSkills(text)].filter((x) => !SOFT_IDS.has(x)).length >= 4) return true; // a list of tools and skills is a fine posting too
    if (words < 12) return false;
    return words < 60 ? hits >= 3 : hits >= 4;
  }

  function matchJobDescription(input, jdText) {
    const d = normalizeResume(input);
    let jd = str(jdText, LIMITS.jd);
    // perks, pay and "how to apply" are not skills ("health insurance", "learning and development stipend") — ignore them when the posting is long enough
    const tail = jd.search(/^\s*(?:what we offer|benefits|perks(?: and benefits)?|how to apply|why join us|compensation|about (?:us|the company))\s*:?\s*$/im);
    if (tail > 0 && wordCount(jd.slice(0, tail)) >= 30) jd = jd.slice(0, tail);
    if (wordCount(jd) < 5) return { score: null, message: "Paste a job description (at least a few lines) to see how well you match." };
    if (!looksLikeJobPosting(jd)) return { score: null, notJd: true, message: "That doesn’t look like a job description. Paste the full posting (role, responsibilities, requirements) and we’ll compare it with your resume." };

    const jdSkills = extractSkills(jd);
    const { all: mine } = detectSkills(d);
    const matchedSkills = [...jdSkills].filter((s) => mine.has(s));
    const missingSkills = [...jdSkills].filter((s) => !mine.has(s));

    // frequent non-skill keywords in the JD that the resume never mentions
    const resumeWords = new Set(wordTokens(resumeToText(d)));
    const freq = {};
    wordTokens(jd).forEach((w) => { if (w.length > 3 && !JD_NOISE.has(w) && !SKILL_ALIAS_TO_ID.has(w)) freq[w] = (freq[w] || 0) + 1; });
    const keywords = Object.keys(freq).filter((w) => freq[w] >= 2).sort((a, b) => freq[b] - freq[a]).slice(0, 12);
    const matchedKeywords = keywords.filter((w) => resumeWords.has(w));
    const missingKeywords = keywords.filter((w) => !resumeWords.has(w));

    const skillCov = jdSkills.size ? matchedSkills.length / jdSkills.size : null;
    const kwCov = keywords.length ? matchedKeywords.length / keywords.length : null;
    let score;
    if (skillCov !== null && kwCov !== null) score = skillCov * 0.75 + kwCov * 0.25;
    else score = skillCov !== null ? skillCov : kwCov !== null ? kwCov : 0;

    const guess = predictFromParts(jd, jdSkills, jdSkills);
    return {
      score: Math.round(score * 100),
      matchedSkills, missingSkills, matchedKeywords, missingKeywords,
      looksLike: guess.signal && guess.roles[0].blend > 0 ? { id: guess.roles[0].id, title: guess.roles[0].title } : null,
    };
  }

  return {
    isSoftSkill: (id) => SOFT_IDS.has(id), looksLikeJobPosting,
    VERSION: "1.0.0", LIMITS, DEMAND_NOTE, ROLES, STRONG_VERBS,
    prettySkill, emptyResume, sampleResume, normalizeResume, resumeToText, toPlainText, parseBullets, wordCount,
    extractSkills, extractListedSkills, listRoles, predictRoles, evaluateResume, matchJobDescription,
  };
});
