import { useEffect, useRef, useState } from "react";
import Engine from "./engine.js";

export const scoreTone = (n) => (n >= 75 ? "good" : n >= 50 ? "mid" : "low");
const ROLE_LIST = Engine.listRoles(), GROUPS = [...new Set(ROLE_LIST.map((x) => x.group))];

/* A drop-down with a search box inside it, so a role can be found by typing ("nurse", "sales", "cad"…). */
function RoleSelect({ value, onChange, autoLabel }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [at, setAt] = useState(0), box = useRef(null), input = useRef(null);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (text) => words.every((w) => text.toLowerCase().includes(w));
  const items = [{ id: "auto", title: autoLabel, group: "" }, ...ROLE_LIST].filter((x) => !words.length || (x.id === "auto" ? hit("auto") : hit(x.title + " " + x.group + " " + x.id)));
  const current = value === "auto" ? autoLabel : (ROLE_LIST.find((x) => x.id === value) || { title: value }).title;
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away); input.current && input.current.focus();
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => { setAt(0); }, [q]);
  useEffect(() => { if (open) { const el = box.current && box.current.querySelector(".ro.on"); el && el.scrollIntoView({ block: "nearest" }); } }, [at, open]);
  const pick = (id) => { onChange(id); setOpen(false); setQ(""); };
  const key = (e) => {
    if (e.key === "Escape") { setOpen(false); setQ(""); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(items.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter" && items[at]) { e.preventDefault(); pick(items[at].id); }
  };
  let lastGroup = null;
  return (
    <div className="f rsel" ref={box} title="Which role your resume is scored against"><span>Scored for</span>
      <button type="button" className="rs-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}><i>{current}</i><b aria-hidden="true">▾</b></button>
      {open && <div className="rs-pop" role="listbox" onKeyDown={key}>
        <input ref={input} className="rs-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search roles…" aria-label="Search roles" />
        <div className="rs-list">
          {items.length === 0 && <div className="rs-none">No role matches “{q}”. Try a shorter word.</div>}
          {items.map((x, i) => { const head = x.group && x.group !== lastGroup ? <div className="rs-g" key={"g" + x.group}>{x.group}</div> : null; lastGroup = x.group || lastGroup;
            return [head, <div key={x.id} role="option" aria-selected={x.id === value} className={"ro" + (i === at ? " on" : "") + (x.id === value ? " cur" : "")} onMouseEnter={() => setAt(i)} onClick={() => pick(x.id)}>{x.title}</div>]; })}
        </div>
      </div>}
    </div>);
}
const LEVEL = { high: "Fix", medium: "Improve", low: "Tip", good: "Good" };

export default function ScorePanel({ r, roles, autoTitle, fromText, hasRole, roleMode, setRoleMode, onAdd, onRemove, canRemove, onFocus, onTailor }) {
  const label = r.total >= 85 ? "Excellent" : r.grade || "";
  return (
    <div className="sp">
      <div className="card">
        <RoleSelect value={roleMode} onChange={setRoleMode} autoLabel={"Auto (" + (autoTitle ? autoTitle + (fromText ? ", from your text" : "") : "none detected") + ")"} />
        <div className="sh"><div className={"ring " + scoreTone(r.total)} style={{ "--p": r.total }}><span>{r.total}</span><small>out of 100</small></div>
          <div className={"gr " + scoreTone(r.total)}>{label}</div><div className="mu">{hasRole ? "for " + r.roleTitle : "general review, no target role"}</div></div>
        {r.breakdown.map((b) => (
          <div className="br" key={b.label}><div><span>{b.label}</span><b>{b.score}/{b.max}</b></div>
            <u><i style={{ width: (b.score / b.max) * 100 + "%", background: b.score / b.max < 0.75 ? "#D98A0B" : "#1F9D6B" }} /></u></div>))}
      </div>
      {!hasRole && (() => { const rs = (r.breakdown.find((b) => /role/i.test(b.label)) || { score: 0 }).score; return (
        <div className="tip low"><b>Note:</b> Role Skill Match needs a target role. We couldn’t tell which one this resume is for yet, so that part scores low. Pick one in “Scored for” above, or add a headline such as “Accountant” or “Digital Marketing Executive”. Without it, your score is <b>{Math.round(((r.total - rs) / 75) * 100)}%</b>.</div>); })()}
      <button className="tj" onClick={onTailor} title="Paste a job description to compare it with your resume">Tailor to a job description →</button>
      <h3>Suggestions</h3>
      {r.suggestions.filter((s) => hasRole || !/postings often ask/i.test(s.text)).slice(0, 7).map((s, i) => <div key={i} className={"tip " + s.level}><b>{LEVEL[s.level]}:</b> {s.text}</div>)}
      {r.bulletIssues.length > 0 && <><h3>Bullet doctor</h3>
        {r.bulletIssues.slice(0, 4).map((b, i) => <div key={i} className="bd" onClick={() => onFocus(b.text)}><i>“{b.text.slice(0, 70)}{b.text.length > 70 ? "…" : ""}”</i><span>{b.issues.join(" · ")}</span></div>)}</>}
      {hasRole ? <><h3>In demand for {r.roleTitle}</h3>
      <div className="chips">{r.inDemand.map((d) => d.have ? (canRemove(d.skill) ? <button key={d.skill} className="c y" onClick={() => onRemove(d.skill)} title="Click to take this skill off your resume again">✓ {Engine.prettySkill(d.skill)}</button> : <span key={d.skill} className="c y">✓ {Engine.prettySkill(d.skill)}</span>)
        : <button key={d.skill} className="c m" onClick={() => onAdd(Engine.prettySkill(d.skill))} title="Add this skill to your resume (only if you really have it)">+ {Engine.prettySkill(d.skill)} <small>~{d.demand}%</small></button>)}</div>
      <p className="mu">Add only skills you really have. Demand figures are curated estimates.</p></> : <p className="mu">Pick a target role above to see in-demand skills for it.</p>}
      <h3>Best-fit roles</h3>
      {roles.topRoles.slice(0, 3).map((x) => <div key={x.id} className="rw"><span>{x.title}</span><b>{x.confidence}%</b></div>)}
    </div>);
}
