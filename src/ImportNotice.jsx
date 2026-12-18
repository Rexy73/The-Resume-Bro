import { useEffect } from "react";

/* Popup shown when an imported file is not a resume. Same dialog style as Tailor to job. */
export default function ImportNotice({ name, reason, onClose, onScratch }) {
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="ov no-print" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="dlg nt-dlg" role="alertdialog" aria-labelledby="nt-h">
      <div className="dh"><h3 id="nt-h">This doesn’t look like a resume</h3><button onClick={onClose} title="Close this window">Close</button></div>
      <p className="nt-file" title={name}>{name}</p>
      <p>This file was not imported. {reason}</p>
      <p>Resume Bro only imports resumes (PDF, Word or a scan of one).</p>
      <p className="warn">If this is a resume, the resume you added is very incomplete. Consider starting from the beginning instead.</p>
      <div className="row nt-act"><button className="pri2" onClick={onScratch} title="Open the template picker and build your resume from scratch">Start from scratch</button><button onClick={onClose} title="Close this window and keep your current resume">Close</button></div>
    </div></div>);
}
