import Engine from "./engine.js";

export const scoreTone = (n) => (n >= 75 ? "good" : n >= 50 ? "mid" : "low");
const ROLE_LIST = Engine.listRoles(), GROUPS = [...new Set(ROLE_LIST.map((x) => x.group))];
const LEVEL = { high: "Fix", medium: "Improve", low: "Tip", good: "Good" };

export default function ScorePanel({ r, roles, autoTitle, fromText, hasRole, roleMode, setRoleMode, onAdd, onRemove, canRemove, onFocus, onTailor }) {
  const label = r.total >= 85 ? "Excellent" : r.grade || "";
  return (
    <div className="sp">
      <div className="card">
        <label className="f" title="Which role your resume is scored against"><span>Scored for</span>
          <select value={roleMode} onChange={(e) => setRoleMode(e.target.value)}>
            <option value="auto">Auto ({autoTitle ? autoTitle + (fromText ? ", from your text" : "") : "none detected"})</option>
            {GROUPS.map((g) => <optgroup key={g} label={g}>{ROLE_LIST.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</optgroup>)}</select></label>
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
