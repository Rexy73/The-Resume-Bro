import Logo from "./Logo.jsx";
import { useMemo, useState } from "react";
import { listResumes, createResume, renameResume, deleteResume, duplicateResume, displayTitle, ago } from "./store.js";

const grade = (s) => (s == null ? "—" : s);
const tone = (s) => (s == null ? "" : s >= 75 ? "good" : s >= 50 ? "mid" : "low");

export default function Dashboard({ user, onOpen, onSignOut }) {
  const [list, setList] = useState(() => listResumes(user.uid));
  const [q, setQ] = useState(""), [renaming, setRenaming] = useState(null), [draft, setDraft] = useState(""), [del, setDel] = useState(null);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "light");
  const refresh = () => setList(listResumes(user.uid));
  const flip = () => { const t = theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("rb-theme", t); } catch {} setTheme(t); };

  const shown = useMemo(() => list.filter((r) => displayTitle(r).toLowerCase().includes(q.trim().toLowerCase())), [list, q]);
  const scores = list.map((r) => r.score).filter((s) => s != null);
  const best = scores.length ? Math.max(...scores) : null;
  const last = list.length ? Math.max(...list.map((r) => r.updated || 0)) : null;
  const first = (user.displayName || user.email || "there").split(/[ @]/)[0];

  const commitRename = (r) => { renameResume(user.uid, r.id, draft.trim()); setRenaming(null); refresh(); };

  return (
    <div className="dash">
      <header className="top">
        <Logo /><b>The Resume Bro</b><div className="sp" />
        <button onClick={flip} title="Switch between light and dark theme">{theme === "dark" ? "☀ Light" : "☾ Dark"}</button>
        <div className="who" title={user.email || ""}>
          {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <span className="av">{first[0].toUpperCase()}</span>}
          <span>{user.isGuest ? "Guest" : user.displayName || user.email}</span>
        </div>
        <button onClick={onSignOut} title={user.isGuest ? "Leave guest mode and return to the login page" : "Log out of your account"}>{user.isGuest ? "Exit guest" : "Log out"}</button>
      </header>

      <main className="dash-main">
        <div className="dash-hd">
          <div><h1>Hi, {first} 👋</h1><p className="mu">{user.isGuest ? "You’re in guest mode: resumes are saved on this device only." : "Your resumes are saved in this browser."}</p></div>
          <button className="pri big" onClick={() => onOpen(createResume(user.uid))} title="Start a new resume from a template, or import one">+ New resume</button>
        </div>

        <div className="stats">
          <div className="stat"><small>Resumes</small><b>{list.length}</b></div>
          <div className="stat"><small>Best ATS score</small><b>{best == null ? "—" : best + "/100"}</b></div>
          <div className="stat"><small>Last edited</small><b>{last ? ago(last) : "—"}</b></div>
        </div>

        <div className="dash-tools">
          <h3>Your resumes</h3>
          {list.length > 0 && <input className="search" placeholder="Search resumes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search resumes" />}
        </div>

        {list.length === 0 ? (
          <div className="empty-dash">
            <div className="emoji">📄</div><h3>No resumes yet</h3>
            <p className="mu">Create one from a template, or import a PDF, Word file or scan you already have.</p>
            <button className="pri" onClick={() => onOpen(createResume(user.uid))}>Create your first resume</button>
          </div>
        ) : (
          <div className="cards">
            <button className="rc new" onClick={() => onOpen(createResume(user.uid))} title="Start a new resume"><span>+</span>New resume</button>
            {shown.map((r) => (
              <div className="rc" key={r.id}>
                <div className="thumb" onClick={() => onOpen(r.id)} title="Open this resume">
                  <div className="paper"><i /><i /><i className="s" /><i /><i /><i className="s" /></div>
                  <span className={"score " + tone(r.score)} title="ATS score">{grade(r.score)}</span>
                </div>
                <div className="meta">
                  {renaming === r.id
                    ? <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => commitRename(r)} onKeyDown={(e) => { if (e.key === "Enter") commitRename(r); if (e.key === "Escape") setRenaming(null); }} />
                    : <b onClick={() => onOpen(r.id)} title="Open this resume">{displayTitle(r)}</b>}
                  <small className="mu">Edited {ago(r.updated || Date.now())}</small>
                </div>
                {del === r.id ? (
                  <div className="acts conf"><span>Delete this resume?</span>
                    <button className="del" onClick={() => { deleteResume(user.uid, r.id); setDel(null); refresh(); }} title="Permanently delete this resume">Yes, delete</button>
                    <button onClick={() => setDel(null)} title="Keep it">Keep</button></div>
                ) : (
                  <div className="acts">
                    <button onClick={() => onOpen(r.id)} title="Open in the editor">Open</button>
                    <button onClick={() => { setDraft(displayTitle(r)); setRenaming(r.id); }} title="Rename this resume">Rename</button>
                    <button onClick={() => { duplicateResume(user.uid, r.id); refresh(); }} title="Make a copy of this resume">Duplicate</button>
                    <button className="del" onClick={() => setDel(r.id)} title="Delete this resume">Delete</button>
                  </div>
                )}
              </div>
            ))}
            {shown.length === 0 && <p className="mu">No resumes match “{q}”.</p>}
          </div>
        )}
      </main>
    </div>
  );
}
