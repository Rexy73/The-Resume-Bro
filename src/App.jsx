import { useEffect, useMemo, useRef, useState } from "react";
import { make } from "./templates.js";
import Start from "./Start.jsx";
import Logo from "./Logo.jsx";
import ImportNotice from "./ImportNotice.jsx";
import { layout, descendants } from "./layout.js";
import Engine from "./engine.js";
import { toResume, addSkillOp, removeSkillOp, setSummaryOp, statedRole } from "./extract.js";
import ScorePanel from "./ScorePanel.jsx";
import Tailor from "./Tailor.jsx";
import { exportPdf } from "./pdfExport.js";
import { saveMeta } from "./store.js";

const W = 794, H = 1123;
const nid = () => "e" + Math.random().toString(36).slice(2, 9);
const clone = (a) => JSON.parse(JSON.stringify(a));
const load = (key) => { try { const v = JSON.parse(localStorage.getItem(key)); if (Array.isArray(v) && v.length) return v; } catch {} return make("blank"); };
const HS = { nw: { top: 0, left: 0 }, ne: { top: 0, left: "100%" }, sw: { top: "100%", left: 0 }, se: { top: "100%", left: "100%" }, w: { top: "50%", left: 0 }, e: { top: "50%", left: "100%" }, s: { top: "100%", left: "50%" } };
const ADD_HINTS = { text: "Add a text box", heading: "Add a heading", line: "Add a divider line", rect: "Add a coloured shape or block", section: "Add an auto-layout section that holds items and reflows them" };
const FIELD_HINTS = { x: "Distance from the left edge of the page", y: "Distance from the top of the page", w: "Width", h: "Height", fs: "Font size", gap: "Space between items in this section", pad: "Space between the section edge and its items" };
const CUR = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", w: "ew-resize", e: "ew-resize", s: "ns-resize" };

/* Snap a free-moving box to page margins/centre and to other elements' edges + centres. */
function snap(n, others, z) {
  const th = 6 / z, tx = [48, W / 2, W - 48], ty = [48, H / 2, H - 48];
  others.forEach((o) => { tx.push(o.x, o.x + o.w / 2, o.x + o.w); ty.push(o.y, o.y + o.h / 2, o.y + o.h); });
  const f = (v, s, ts) => { let b = null; for (const a of [0, s / 2, s]) for (const t of ts) { const d = t - (v + a); if (Math.abs(d) < th && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, t }; } return b; };
  const bx = f(n.x, n.w, tx), by = f(n.y, n.h, ty);
  return { x: bx ? n.x + bx.d : n.x, y: by ? n.y + by.d : n.y, g: { x: bx ? [bx.t] : [], y: by ? [by.t] : [] } };
}

/* Document with undo/redo. snapshot() records a restore point; set() edits. */
function useDoc(key) {
  const [els, setEls] = useState(() => load(key));
  const cur = useRef(els), past = useRef([]), fut = useRef([]);
  cur.current = els;
  const snapshot = () => { past.current.push(cur.current); if (past.current.length > 100) past.current.shift(); fut.current = []; };
  const set = (f, record = true) => { if (record) snapshot(); setEls(typeof f === "function" ? f(cur.current) : f); };
  const undo = () => { if (past.current.length) { fut.current.push(cur.current); setEls(past.current.pop()); } };
  const redo = () => { if (fut.current.length) { past.current.push(cur.current); setEls(fut.current.pop()); } };
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(els)); } catch {} }, [els]);
  return { els, set, snapshot, undo, redo };
}

export default function App({ uid, rid, storageKey, title, onBack }) {
  const doc = useDoc(storageKey), { els } = doc;
  const [sel, setSel] = useState(null), [edit, setEdit] = useState(null), [z, setZ] = useState(() => { try { const w = innerWidth, room = w <= 900 ? w - 32 : w <= 1180 ? w - 570 : 0; return room ? Math.max(0.3, Math.min(0.8, Math.floor((room / 794) * 100) / 100)) : 0.8; } catch { return 0.8; } }); // small screens start zoomed to fit the page
  const [away, setAway] = useState(false); // phones: true once the page has been scrolled past, so a "back to editing" button can show
  useEffect(() => { const f = () => setAway(innerWidth <= 900 && scrollY > 260); f(); addEventListener("scroll", f, { passive: true }); addEventListener("resize", f); return () => { removeEventListener("scroll", f); removeEventListener("resize", f); }; }, []);
  const [guides, setGuides] = useState({ x: [], y: [] }), [live, setLive] = useState(null), [drag, setDrag] = useState(null), [hover, setHover] = useState(null);
  const fileRef = useRef(), pdfRef = useRef(), edRef = useRef(), pageRef = useRef();
  const [imp, setImp] = useState(null), [notice, setNotice] = useState(null), [busy, setBusy] = useState(""), [tab, setTab] = useState("score"), [roleMode, setRoleMode] = useState("auto"), [jd, setJd] = useState(""), [tailor, setTailor] = useState(false);
  const [start, setStart] = useState(() => { try { return localStorage.getItem(storageKey) ? false : "first"; } catch { return "first"; } });
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "light");
  const flipTheme = () => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("rb-theme", t); } catch {} setTheme(t); };
  const downloadPdf = async () => {
    setSel(null); setEdit(null); setBusy("Making PDF…");
    await new Promise((r) => setTimeout(r, 80)); // let the selection outline disappear first
    try { const n = await exportPdf(pageRef.current, z, pages, resume.fullName); if (n) alert(`${n} character(s) outside the standard PDF fonts were replaced with “?”. Use Print for full Unicode text.`); }
    catch (e) { alert("Could not make the PDF: " + (e.message || e)); }
    setBusy("");
  };
  const pickTemplate = (tid) => { doc.set(make(tid)); setSel(null); setEdit(null); setTab("score"); setStart(false); };

  const view = useMemo(() => layout(live ? els.map((e) => (e.id === live.id ? { ...e, text: live.text } : e)) : els), [els, live]);
  const byId = useMemo(() => new Map(view.map((e) => [e.id, e])), [view]);
  const cur = sel && byId.get(sel);
  const resume = useMemo(() => toResume(view), [view]), roles = useMemo(() => Engine.predictRoles(resume), [resume]);
  const stated = useMemo(() => statedRole(resume), [resume]), autoId = stated || (roles.bestRole && roles.detectedSkills.length >= 2 ? roles.bestRole.id : null); // a single stray skill is not a signal
  const report = useMemo(() => Engine.evaluateResume(resume, roleMode === "auto" ? autoId || "frontend" : roleMode), [resume, autoId, roleMode]);
  const firstRun = useRef(true);
  useEffect(() => { if (uid) saveMeta(uid, rid, { name: resume.fullName || "", score: report.total }, !firstRun.current); firstRun.current = false; }, [els, report.total]); // eslint-disable-line
  const autoTitle = autoId && Engine.listRoles().find((x) => x.id === autoId).title;
  const addSkill = (name) => doc.set((a) => addSkillOp(a, name, nid)), removeSkill = (id) => doc.set((a) => removeSkillOp(a, id)), canRemove = (id) => resume.skills.split(/\s*,\s*/).some((x) => Engine.extractListedSkills(x).has(id)), useSummary = (t) => { doc.set((a) => setSummaryOp(a, t, nid)); setTailor(false); };
  const focusText = (t) => { const e = view.find((x) => x.type === "text" && x.text.includes(t)); if (e) { setSel(e.id); setTab("design"); } };
  const pages = Math.max(1, Math.ceil(Math.max(0, ...view.filter((e) => e.type !== "frame").map((e) => e.y + e.h)) / H));
  const par = cur && cur.p && byId.get(cur.p), inRow = par && par.dir === "row";
  const depth = (e) => { let d = 0; while (e.p && byId.get(e.p)) { e = byId.get(e.p); d++; } return d; };
  const patch = (id, p, record = true) => doc.set((a) => a.map((e) => (e.id === id ? { ...e, ...p } : e)), record);

  function finishEdit() {
    if (edit && edRef.current) {
      const t = edRef.current.innerText.replace(/\n$/, ""), old = els.find((x) => x.id === edit);
      if (old && old.text !== t) patch(edit, { text: t });
    }
    setEdit(null); setLive(null);
  }

  function handlesFor(n) {
    const p = n.p && byId.get(n.p), row = p && p.dir === "row";
    if (n.type === "rect") return !p ? ["nw", "ne", "sw", "se"] : row ? ["e", "s"] : ["s"];
    return !p || row ? ["w", "e"] : [];
  }

  function down(e, el, mode) {
    e.stopPropagation();
    if (edit === el.id) return;
    if (edit) finishEdit();
    setSel(el.id); setTab("design");
    const sx = e.clientX, sy = e.clientY, o = { ...el }, skip = new Set([el.id, ...descendants(els, el.id)]);
    const others = view.filter((x) => !skip.has(x.id));
    let started = false, last = null;
    const target = (px, py) => {
      let best = null;
      for (const f of view) if (f.type === "frame" && !skip.has(f.id) && px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h && (!best || depth(f) > depth(best))) best = f;
      // dragging a section near the top/bottom edge of another section reorders it beside that section
      if (el.type === "frame" && best && best.p && byId.get(best.p) && (py < best.y + best.h * 0.3 || py > best.y + best.h * 0.7)) best = byId.get(best.p);
      return best;
    };
    const mv = (ev) => {
      const dx = (ev.clientX - sx) / z, dy = (ev.clientY - sy) / z;
      if (!started) { if (Math.abs(dx) + Math.abs(dy) < 3) return; started = true; doc.snapshot(); }
      if (mode === "move") {
        const n = { x: o.x + dx, y: o.y + dy, w: o.w, h: o.h }, r = pageRef.current.getBoundingClientRect();
        const px = (ev.clientX - r.left) / z, py = (ev.clientY - r.top) / z, t = target(px, py);
        setHover(t ? t.id : null); last = { n, t, px, py };
        if (o.p) { setDrag({ ids: skip, dx: n.x - o.x, dy: n.y - o.y }); setGuides({ x: [], y: [] }); }
        else { if (!t) { const s = snap(n, others, z); n.x = s.x; n.y = s.y; setGuides(s.g); } else setGuides({ x: [], y: [] });
          doc.set((a) => a.map((x) => (x.id === o.id ? { ...x, x: n.x, y: n.y } : x)), false); last.n = n; }
      } else {
        const p = {};
        if (mode.includes("e")) p.w = Math.max(30, o.w + dx);
        if (mode.includes("w")) { p.w = Math.max(30, o.w - dx); if (!o.p) p.x = o.x + o.w - p.w; }
        if (mode.includes("s")) p.h = Math.max(4, o.h + dy);
        if (mode.includes("n")) { p.h = Math.max(4, o.h - dy); p.y = o.y + o.h - p.h; }
        doc.set((a) => a.map((x) => (x.id === o.id ? { ...x, ...p } : x)), false);
      }
    };
    const up = () => {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      setGuides({ x: [], y: [] }); setHover(null); setDrag(null);
      if (!started || mode !== "move" || !last) return;
      const { n, t, px, py } = last;
      if (t) { // drop into a section: insert before the first sibling that sits after the pointer
        const sibs = view.filter((x) => x.p === t.id && x.id !== o.id), row = t.dir === "row";
        const before = sibs.find((s) => (row ? px < s.x + s.w / 2 : py < s.y + s.h / 2));
        doc.set((a) => { const b = a.filter((x) => x.id !== o.id), me = { ...a.find((x) => x.id === o.id), p: t.id }; b.splice(before ? b.findIndex((x) => x.id === before.id) : b.length, 0, me); return b; }, false);
      } else if (o.p) patch(o.id, { p: undefined, x: Math.round(n.x), y: Math.round(n.y) }, false); // dragged out: becomes free
    };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up); // pointercancel: the browser took the touch over to scroll
  }

  const add = (kind) => {
    const p = cur && cur.type === "frame" ? cur.id : undefined, base = { id: nid(), p, x: 60, y: 60, w: 240 };
    const el = kind === "text" ? { ...base, type: "text", h: 20, text: "New text", fs: 12, fw: 400, color: "#1c2430", align: "left" }
      : kind === "heading" ? { ...base, type: "text", h: 20, text: "Section title", fs: 14, fw: 700, color: "#0E7C86", align: "left" }
      : kind === "line" ? { ...base, type: "rect", w: 300, h: 2, bg: "#0F2A3D" }
      : kind === "section" ? { ...base, type: "frame", name: "Section", w: 300, h: 44, dir: "col", gap: 8, pad: 12, fill: "#F3F8F8" }
      : { ...base, type: "rect", w: 180, h: 80, bg: "#E3F1F2" };
    doc.set((a) => [...a, el]); setSel(el.id);
  };
  const showPanel = () => { if (innerWidth <= 900) setTimeout(() => document.querySelector(".app .right")?.scrollIntoView({ block: "start" }), 30); }; // phones: the two tabs differ in length, so go to the top of the panel after switching
  const remove = () => { if (!sel) return; const ids = new Set([sel, ...descendants(els, sel)]); doc.set((a) => a.filter((e) => !ids.has(e.id))); setSel(null); };
  const dupe = () => { if (!cur || cur.type === "frame") return; const c = { ...els.find((e) => e.id === sel), id: nid() }; if (!c.p) { c.x += 16; c.y += 16; } doc.set((a) => { const i = a.findIndex((e) => e.id === sel), b = [...a]; b.splice(i + 1, 0, c); return b; }); setSel(c.id); };
  const order = (d) => doc.set((a) => { const me = a.find((e) => e.id === sel), sib = a.map((e, i) => [e, i]).filter(([e]) => e.p === me.p), k = sib.findIndex(([e]) => e.id === sel), t = sib[k + d]; if (!t) return a; const b = [...a], i = a.indexOf(me); [b[i], b[t[1]]] = [b[t[1]], b[i]]; return b; });
  const wrap = () => { const f = { id: nid(), type: "frame", name: "Section", x: cur.x, y: cur.y, w: cur.w, h: 44, dir: "col", gap: 6, pad: 0, p: cur.p }; doc.set((a) => { const i = a.findIndex((e) => e.id === sel), b = a.map((e) => (e.id === sel ? { ...e, p: f.id } : e)); b.splice(i, 0, f); return b; }); setSel(f.id); };
  const ungroup = () => { doc.set((a) => a.filter((e) => e.id !== sel).map((e) => (e.p === sel ? { ...e, p: cur.p, x: byId.get(e.id).x, y: byId.get(e.id).y } : e))); setSel(null); };

  useEffect(() => {
    const key = (e) => {
      if (edit || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const m = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (m && k === "z") { e.preventDefault(); e.shiftKey ? doc.redo() : doc.undo(); }
      else if (m && k === "y") { e.preventDefault(); doc.redo(); }
      else if (m && k === "d") { e.preventDefault(); dupe(); }
      else if ((k === "delete" || k === "backspace") && sel) { e.preventDefault(); remove(); }
      else if (k === "escape") setSel(null);
      else if (sel && k.startsWith("arrow")) {
        e.preventDefault();
        if (cur.p) { if (k === "arrowup" || k === "arrowleft") order(-1); else order(1); } // inside a section: reorder
        else { const s = e.shiftKey ? 10 : 1; patch(sel, { x: cur.x + (k === "arrowright" ? s : k === "arrowleft" ? -s : 0), y: cur.y + (k === "arrowdown" ? s : k === "arrowup" ? -s : 0) }); }
      }
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  });

  const openFile = async (f) => {
    setBusy("Reading file…");
    try {
      const word = /\.docx$/i.test(f.name), img = /^image\//.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name);
      const mod = word ? await import("./docxImport.js") : await import("./pdfImport.js");
      const res = await (word ? mod.importDocx(f) : img ? mod.importImage(f, setBusy) : mod.importPdf(f, setBusy));
      const { checkResume } = await import("./resumeCheck.js"), chk = checkResume(res.els, { scanned: img || !!res.ocr });
      if (!chk.ok) { setNotice({ name: f.name, reason: chk.reason }); setBusy(""); return; }
      setImp({ ...res, name: f.name });
    } catch (e) { alert(e.message || "Could not read that file."); }
    setBusy("");
  };
  const exportJson = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(els, null, 2)], { type: "application/json" })); a.download = "resume.json"; a.click(); };
  const importJson = async (f) => { try { const v = JSON.parse(await f.text()); if (!Array.isArray(v)) throw 0; const ok = v.filter((e) => e && e.id && e.type && isFinite(e.x)); doc.set(ok); setSel(null); } catch { alert("That file is not a backup from The Resume Bro."); } };

  const P = ({ k, label, step = 1, off }) => (
    <label className={"f" + (off ? " off" : "")} title={FIELD_HINTS[k] || label}><span>{label}</span>
      <input type="number" step={step} disabled={off} value={Math.round((cur[k] ?? 0) * 10) / 10} onChange={(e) => patch(sel, { [k]: +e.target.value })} /></label>);
  const rows = []; const walk = (p, d) => view.filter((e) => (e.p && byId.has(e.p) ? e.p : undefined) === p).forEach((e) => { rows.push([e, d]); if (e.type === "frame") walk(e.id, d + 1); }); walk(undefined, 0);
  const ordered = [...view.filter((e) => e.type === "frame"), ...view.filter((e) => e.type !== "frame")];

  return (
    <div className="app">
      <header className="top no-print">
        <Logo />
        {onBack && <button className="back" onClick={onBack} title="Back to your dashboard (your work is saved automatically)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>Dashboard</button>}
        <div className="doc"><b>{title || "Resume"}</b><span className="saved" title="Changes are saved automatically in this browser"><i />Saved</span></div><div className="sp" />
        <button className={"pill " + (report.total >= 75 ? "good" : report.total >= 50 ? "mid" : "low")} onClick={() => { setSel(null); setTab("score"); if (innerWidth <= 900) document.querySelector(".app .right")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} title="Your ATS score out of 100. Click to see the breakdown and suggestions"><i className="dot" />ATS {report.total}</button>
        <button className="vio" onClick={() => setTailor(true)} title="Paste a job description to see which of its skills your resume is missing">Tailor to job</button>
        <div className="fgrp">
          <button onClick={() => setStart("new")} title="Start a new resume from a template, or import one (replaces the current page; undo with Ctrl+Z)">New</button>
          <button onClick={() => pdfRef.current.click()} disabled={!!busy} title="Import an existing resume: PDF, Word (.docx) or a scan/photo (PNG, JPG, WebP)">{busy || "Import"}</button>
          <button onClick={() => fileRef.current.click()} title="Restore a resume from a backup file (.json) you saved earlier">Restore</button>
          <button onClick={exportJson} title="Save an editable backup (.json) you can Restore later">Backup</button>
          <button onClick={() => { setSel(null); setTimeout(print, 50); }} title="Open the browser print dialog (also lets you save as PDF; best for non-English text)">Print</button>
        </div>
        <button className="icon" onClick={flipTheme} aria-label="Switch theme" title="Switch between light and dark theme">{theme === "dark" ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg> : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" /></svg>}</button>
        <button className="pri" onClick={downloadPdf} disabled={!!busy} title="Download your resume as a PDF file">Download PDF</button>
        <input ref={pdfRef} type="file" accept="application/pdf,.pdf,.docx,image/png,image/jpeg,image/webp,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; f && openFile(f); }} />
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => e.target.files[0] && importJson(e.target.files[0])} />
      </header>

      <aside className="left no-print">
        <div className="palette">
          {[["text", "T", "Text"], ["heading", "H", "Heading"], ["line", "―", "Line"], ["rect", "▭", "Shape"], ["section", "▤", "Section"]].map(([k, g, l]) => <button key={k} onClick={() => add(k)} title={ADD_HINTS[k] + (cur && cur.type === "frame" ? " (inside “" + cur.name + "”)" : "")}><b>{g}</b>{l}</button>)}
          <hr />
          <button className="ic" onClick={doc.undo} aria-label="Undo" title="Undo the last change (Ctrl+Z)">↶</button>
          <button className="ic" onClick={doc.redo} aria-label="Redo" title="Redo the change you undid (Ctrl+Shift+Z)">↷</button>
        </div>
        <div className="lcard"><div className="lh"><b>Layers</b><span>{pages} page{pages > 1 ? "s" : ""}</span></div>
        <div className="layers">{rows.map(([e, d]) => (
          <div key={e.id} className={"layer" + (e.id === sel ? " on" : "")} style={{ paddingLeft: 8 + d * 14 }} onClick={() => setSel(e.id)}>
            <b>{e.type === "frame" ? "▤" : e.type === "text" ? "T" : "▭"}</b>{e.type === "frame" ? e.name : e.type === "text" ? (e.text.replace(/\s+/g, " ").slice(0, 24) || "Empty text") : e.h <= 6 ? "Line" : "Shape"}</div>))}</div></div>
      </aside>

      {cur && <div className="selbar no-print" role="toolbar" aria-label="Selected element">
        <button className="del" onClick={remove} title="Delete the selected element">Delete</button>
        {cur.type !== "frame" && <button onClick={dupe} title="Make a copy of the selected element">Duplicate</button>}
        <button className="go" onClick={() => { setTab("design"); document.querySelector(".app .right")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} title="Open the Design panel for the selected element">Design ↓</button>
        <button onClick={() => document.querySelector(".app .lcard")?.scrollIntoView({ behavior: "smooth", block: "start" })} title="Jump to the Layers list">Layers ↓</button>
        <button className="x" onClick={() => setSel(null)} aria-label="Deselect" title="Deselect">✕</button>
      </div>}
      {away && <button className="to-page no-print" onClick={() => document.querySelector(".app .stage")?.scrollIntoView({ behavior: "smooth", block: "start" })} title="Back to the page you are editing"><span aria-hidden="true">↑</span> Back to editing</button>}
      <div className="zbar no-print">
        <button onClick={() => setZ((v) => Math.max(0.3, +(v - 0.1).toFixed(1)))} aria-label="Zoom out" title="Zoom out">−</button><span>{Math.round(z * 100)}%</span><button onClick={() => setZ((v) => Math.min(1.5, +(v + 0.1).toFixed(1)))} aria-label="Zoom in" title="Zoom in">+</button>
        <i /><span className="pg">{pages} page{pages > 1 ? "s" : ""}</span>
      </div>

      <main className="stage" onPointerDown={() => { finishEdit(); setSel(null); }}>
        <div className="pw" style={{ width: W * z, height: H * pages * z }}>
          <div className="page" ref={pageRef} style={{ transform: `scale(${z})`, height: H * pages, "--pages": pages }}>
            {Array.from({ length: pages - 1 }, (_, k) => <div key={k} className="pb" style={{ top: (k + 1) * H }}><i>Page {k + 2}</i></div>)}
            {ordered.map((e) => {
              const on = e.id === sel, editing = e.id === edit, hs = 9 / z, dg = drag && drag.ids.has(e.id);
              const st = { left: e.x + (dg ? drag.dx : 0), top: e.y + (dg ? drag.dy : 0), width: e.w, height: e.h, opacity: dg ? 0.8 : 1, zIndex: dg ? 4 : undefined };
              const css = e.type === "rect" ? { ...st, background: e.bg } : e.type === "frame" ? { ...st, background: e.fill }
                : { ...st, fontSize: e.fs, fontWeight: e.fw, color: e.color, textAlign: e.align, fontFamily: e.font, lineHeight: e.lh || 1.5 };
              return (
                <div key={e.id} className={"el" + (e.type === "frame" ? " frame" : "") + (on ? " on" : "") + (hover === e.id ? " hv" : "")} style={css}
                  onPointerDown={(ev) => down(ev, e, "move")} onDoubleClick={() => e.type === "text" && setEdit(e.id)}>
                  {e.type === "frame" && <i className="fl" style={{ transform: `scale(${1 / z})` }}>{e.name}</i>}
                  {e.type === "text" && (editing
                    ? <div className="ed" contentEditable suppressContentEditableWarning autoFocus ref={(n) => { edRef.current = n; if (n && document.activeElement !== n) n.focus(); }}
                        onInput={(ev) => setLive({ id: e.id, text: ev.currentTarget.innerText })} onBlur={finishEdit}>{els.find((x) => x.id === e.id)?.text}</div>
                    : e.text)}
                  {on && !editing && <>
                    <i className="tag" style={{ transform: `translateX(-50%) scale(${1 / z})` }}>{Math.round(e.w)} × {Math.round(e.h)}</i>
                    {handlesFor(e).map((m) => <i key={m} className="h" style={{ width: hs, height: hs, marginLeft: -hs / 2, marginTop: -hs / 2, cursor: CUR[m], ...HS[m] }} onPointerDown={(ev) => down(ev, e, m)} />)}
                  </>}
                </div>);
            })}
            {guides.x.map((g) => <div key={"x" + g} className="g" style={{ left: g, top: 0, bottom: 0, width: 1 / z }} />)}
            {guides.y.map((g) => <div key={"y" + g} className="g" style={{ top: g, left: 0, right: 0, height: 1 / z }} />)}
          </div>
        </div>
      </main>

      <aside className="right no-print"><div className="panel">
        <div className="tabs"><button className={tab === "score" ? "on" : ""} onClick={() => { setTab("score"); showPanel(); }} title="Live ATS score, suggestions and in-demand skills">Score</button><button className={tab === "design" ? "on" : ""} onClick={() => { setTab("design"); showPanel(); }} title="Position, size, colour and arrange the selected element">Design</button></div>
        {tab === "score" ? <ScorePanel r={report} roles={roles} autoTitle={autoTitle} fromText={!!stated} hasRole={roleMode !== "auto" || !!autoId} roleMode={roleMode} setRoleMode={setRoleMode} onAdd={addSkill} onRemove={removeSkill} canRemove={canRemove} onFocus={focusText} onTailor={() => setTailor(true)} /> : !cur ? <p className="mu pad"><b>Sections auto-layout.</b> Text grows, everything below moves down.<br /><br />Drag an element into a section or between items to reorder; drag it out to set it free. Grab a section by its name tag. Select a section, then Add, to put new items inside it.<br /><br />Ctrl+Z undo · Ctrl+D duplicate · Delete remove · Arrows nudge (inside a section they reorder).</p> : <>
          {cur.type === "frame" && <label className="f name"><span>Name</span><input value={cur.name} onChange={(e) => patch(sel, { name: e.target.value })} /></label>}
          <h3>{cur.p ? "Size · positioned by section" : "Position & size"}</h3>
          <div className="grid"><P k="x" label="X" off={!!cur.p} /><P k="y" label="Y" off={!!cur.p} /><P k="w" label="W" off={!!par && !inRow} /><P k="h" label="H" off={cur.type !== "rect"} /></div>
          {cur.type === "text" && <>
            <h3>Text</h3>
            <div className="grid"><P k="fs" label="Size" step={0.5} />
              <label className="f"><span>Weight</span><select value={cur.fw} onChange={(e) => patch(sel, { fw: +e.target.value })}><option value="400">Regular</option><option value="600">Semi</option><option value="700">Bold</option></select></label></div>
            <div className="grid"><label className="f"><span>Colour</span><input type="color" value={cur.color} onChange={(e) => patch(sel, { color: e.target.value })} /></label>
              <div className="seg">{["left", "center", "right"].map((a) => <button key={a} className={cur.align === a ? "on" : ""} onClick={() => patch(sel, { align: a })} title={"Align text " + a}>{a[0].toUpperCase()}</button>)}</div></div></>}
          {cur.type === "rect" && <><h3>Fill</h3><div className="grid"><label className="f"><span>Colour</span><input type="color" value={cur.bg} onChange={(e) => patch(sel, { bg: e.target.value })} /></label></div></>}
          {cur.type === "frame" && <>
            <h3>Auto layout</h3>
            <div className="seg" style={{ marginBottom: 6 }}>{[["col", "Column ↓"], ["row", "Row →"]].map(([k, l]) => <button key={k} className={(cur.dir || "col") === k ? "on" : ""} onClick={() => patch(sel, { dir: k })} title={k === "col" ? "Stack items top to bottom" : "Lay items out side by side"}>{l}</button>)}</div>
            <div className="grid"><P k="gap" label="Gap" /><P k="pad" label="Padding" /></div>
            <div className="grid"><label className="f"><span>Fill</span><input type="color" value={cur.fill || "#ffffff"} onChange={(e) => patch(sel, { fill: e.target.value })} /></label><button className="mini" onClick={() => patch(sel, { fill: undefined })} title="Remove the background colour from this section">No fill</button></div></>}
          <h3>Arrange</h3>
          <div className="row">
            <button onClick={() => order(cur.p ? -1 : 1)} title={cur.p ? "Move earlier within its section (Up arrow)" : "Bring in front of other elements"}>{cur.p ? "Move up" : "Forward"}</button><button onClick={() => order(cur.p ? 1 : -1)} title={cur.p ? "Move later within its section (Down arrow)" : "Send behind other elements"}>{cur.p ? "Move down" : "Back"}</button>
            {cur.type !== "frame" && <button onClick={dupe} title="Make a copy of the selected element (Ctrl+D)">Duplicate</button>}
            {cur.type !== "frame" ? <button onClick={wrap} title="Put this element inside a new auto-layout section">Wrap in section</button> : <button onClick={ungroup} title="Release the items inside and remove this section">Ungroup</button>}
            <button className="del" onClick={remove} title="Delete the selected element (Delete key)">Delete</button>
          </div>
        </>}
      </div></aside>
      {start && <Start first={start === "first"} onPick={pickTemplate} onClose={() => setStart(false)} onImport={() => { setStart(false); pdfRef.current.click(); }} onBackup={() => { setStart(false); fileRef.current.click(); }} />}
      {notice && <ImportNotice name={notice.name} reason={notice.reason} onClose={() => setNotice(null)} onScratch={() => { setNotice(null); setStart("new"); }} />}
      {tailor && <Tailor resume={resume} jd={jd} setJd={setJd} onClose={() => setTailor(false)} onAdd={addSkill} onRemove={removeSkill} canRemove={canRemove} onUseSummary={useSummary} />}
      {imp && <div className="ov no-print"><div className="dlg">
        <div className="dh"><h3>Check what we found</h3><span className="mu">{imp.name}</span></div>
        <div className="rv"><div className="orig">{imp.thumb ? <img src={imp.thumb} alt="Original page" /> : <div className="pre">{imp.preview}</div>}</div>
          <div>{imp.report.rows.map((r, i) => <div className="rw" key={i}><span>{r.label}</span><b className={r.ok ? "ok" : "wn"}>{r.ok ? "Found" : "Review"}</b></div>)}
            {imp.report.warnings.map((w, i) => <p className="warn" key={i}>{w}</p>)}
            <p className="mu" style={{ margin: "10px 0" }}>Your resume is rebuilt as sections you can drag, edit and restyle. Colours and exact fonts are not carried over. You can undo this import.</p>
            <div className="row"><button className="pri2" onClick={() => { doc.set(imp.els); setSel(null); setImp(null); }} title="Load the imported resume into the editor (you can undo this)">Open in editor</button><button onClick={() => setImp(null)} title="Discard this import and keep your current resume">Cancel</button></div></div></div>
      </div></div>}
    </div>);
}
