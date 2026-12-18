import { useMemo } from "react";
import Engine from "./engine.js";
import { suggestSummary } from "./extract.js";

export default function Tailor({ resume, jd, setJd, onClose, onAdd, onRemove, canRemove, onUseSummary }) {
  const m = useMemo(() => Engine.matchJobDescription(resume, jd), [resume, jd]), ready = m.score != null;
  const summary = useMemo(() => (ready ? suggestSummary(resume, jd, m) : ""), [resume, jd, m, ready]);
  return (
    <div className="ov no-print"><div className="dlg tj-dlg">
      <div className="jl"><div className="dh"><h3>Tailor to a job</h3><button onClick={onClose} title="Close this window">Close</button></div>
        <p className="mu">Paste the job description. We show the skills it asks for and a summary written for it.</p>
        <textarea value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste the job description here…" /><span className="mu">{Engine.wordCount(jd)} words</span></div>
      <div className="jr">{!ready ? <div className="empty">{m.message || "Paste a job posting to see the skills it asks for and a summary written for it."}</div> : <>
        <div className="match"><span>{m.score}%</span><div><b>Keyword match</b><small>{m.matchedSkills.length} of {m.matchedSkills.length + m.missingSkills.length} skills the job asks for are on your resume</small></div></div>
        <h3>Skills the job asks for</h3>
        <div className="chips">{m.matchedSkills.map((s) => canRemove(s) ? <button key={s} className="c y" onClick={() => onRemove(s)} title="Click to take this skill off your resume again">✓ {Engine.prettySkill(s)}</button> : <span key={s} className="c y" title="Already on your resume (in your experience or projects)">✓ {Engine.prettySkill(s)}</span>)}
          {m.missingSkills.map((s) => <button key={s} className="c m" onClick={() => onAdd(Engine.prettySkill(s))} title="Add this skill to your resume (only if you really have it)">+ {Engine.prettySkill(s)}</button>)}</div>
        <p className="mu">Click to add — only skills you really have. Click a green tick to take it off again.</p>
        {m.missingKeywords.length > 0 && <p className="mu">Repeated in the posting but not on your resume: {m.missingKeywords.slice(0, 6).join(", ")}</p>}
        <h3>Suggested summary</h3><div className="sumcard">{summary}</div>
        <button className="pri2 go" onClick={() => onUseSummary(summary)} title="Replace your resume summary with this one">Use this summary</button>
        <p className="mu">Built only from facts already in your resume.</p></>}</div>
    </div></div>);
}
