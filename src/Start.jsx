import { useEffect } from "react";
import { TEMPLATES } from "./templates.js";

const bars = (rows) => rows.map(([w, c], i) => <i key={i} className={c} style={{ width: w + "%" }} />);
const HEAD = [[55, "wn"], [35, "wt"], [100, "wr"]], SEC = [[30, "wh"], [95], [80], [88]];
const WIRE = {
  blank: <>{bars(HEAD)}</>,
  classic: <>{bars(HEAD)}{bars([...SEC, ...SEC, ...SEC])}</>,
  compact: <div className="tight">{bars(HEAD)}{bars([...SEC, ...SEC, ...SEC, ...SEC])}</div>,
  modern: <>{bars(HEAD)}{bars([[95], [70]])}<div className="cols"><div>{bars([...SEC, ...SEC])}</div><div>{bars([...SEC, ...SEC])}</div></div></>,
};
WIRE.example = WIRE.modern;
WIRE.minimal = WIRE.classic;
WIRE.sidebar = <>{bars(HEAD)}{bars([[95], [70]])}<div className="cols rev"><div>{bars([...SEC, ...SEC])}</div><div>{bars([...SEC, ...SEC])}</div></div></>;

export default function Start({ first, onPick, onImport, onBackup, onClose }) {
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="ov no-print"><div className="dlg st">
      <div className="st-hd">
        <div className="t"><h2>{first ? "Start your resume" : "New resume"}</h2>
          <p className="mu">{first ? "Pick a layout, or bring in a resume you already have. Everything stays in your browser, and you can change anything later." : "This replaces the resume on the page. You can undo it with Ctrl+Z."}</p></div>
        <div className="skipw">{first && <span className="hint">Start from Scratch</span>}
          <button className="skip" onClick={onClose} title={first ? "Skip and start with a blank page" : "Close without changing your resume"}>{first ? "Skip" : "Cancel"} <span aria-hidden="true">✕</span></button></div>
      </div>
      <div className="st-body"><div className="tcs">{TEMPLATES.map((t) => (
        <button key={t.id} className="tc" onClick={() => onPick(t.id)} title={"Start with the " + t.name + " layout"}><div className="wire">{WIRE[t.id]}</div><b>{t.name}</b><span>{t.desc}</span></button>))}
        <div className="tc how"><b>How it works</b><span>Drag text into sections and they reflow.<br />Click any text to edit it; the Score tab updates live.<br />Tailor to job matches a posting.</span></div></div></div>
      <div className="stf"><button onClick={onImport} title="Choose a PDF, Word file or scanned image of your resume">Import a PDF, Word file or scan…</button><button onClick={onBackup} title="Open a .json backup you saved with the Backup button">Open a backup (.json)</button></div>
    </div></div>);
}
