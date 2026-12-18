// Per-account resume storage (browser localStorage, keyed by user id).
const IDX = (u) => `rb:${u}:index`, DOC = (u, id) => `rb:${u}:doc:${id}`, LEGACY = "rb-canvas-v2";
const rid = () => "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const docKey = DOC;
export function listResumes(uid) {
  // The first account to sign in on this browser inherits the resume made before accounts existed.
  if (localStorage.getItem(IDX(uid)) === null && localStorage.getItem(LEGACY) && !localStorage.getItem("rb-legacy-claimed")) {
    const id = rid();
    try { localStorage.setItem(DOC(uid, id), localStorage.getItem(LEGACY)); localStorage.setItem("rb-legacy-claimed", uid); } catch {}
    write(IDX(uid), [{ id, title: "My resume", name: "", score: null, updated: Date.now() }]);
  }
  return read(IDX(uid), []);
}
const save = (uid, list) => write(IDX(uid), list);
export function createResume(uid, title = "") {
  const id = rid(); save(uid, [{ id, title, name: "", score: null, updated: Date.now() }, ...listResumes(uid)]); return id;
}
export function renameResume(uid, id, title) { save(uid, listResumes(uid).map((r) => (r.id === id ? { ...r, title } : r))); }
export function deleteResume(uid, id) { save(uid, listResumes(uid).filter((r) => r.id !== id)); try { localStorage.removeItem(DOC(uid, id)); } catch {} }
export function duplicateResume(uid, id) {
  const src = listResumes(uid).find((r) => r.id === id); if (!src) return null;
  const n = rid(); try { const d = localStorage.getItem(DOC(uid, id)); if (d) localStorage.setItem(DOC(uid, n), d); } catch {}
  save(uid, [{ ...src, id: n, title: (src.title || src.name || "Untitled resume") + " (copy)", updated: Date.now() }, ...listResumes(uid)]); return n;
}
export function saveMeta(uid, id, meta, touch) {
  save(uid, listResumes(uid).map((r) => (r.id === id ? { ...r, ...meta, ...(touch ? { updated: Date.now() } : {}) } : r)));
}
export const displayTitle = (r) => r.title || (r.name ? r.name + "'s resume" : "Untitled resume");
export function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago";
  if (s < 86400) return Math.floor(s / 3600) + " h ago"; if (s < 86400 * 30) return Math.floor(s / 86400) + " d ago";
  return new Date(t).toLocaleDateString();
}
