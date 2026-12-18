import { useEffect, useState } from "react";
import App from "./App.jsx";
import AuthScreen from "./AuthScreen.jsx";
import Dashboard from "./Dashboard.jsx";
import { watchAuth, logout } from "./firebase.js";
import { docKey, listResumes, displayTitle } from "./store.js";

const GUEST = { uid: "guest", displayName: "Guest", isGuest: true };
const route = () => { const m = location.hash.match(/^#\/edit\/([\w-]+)/); return m ? m[1] : null; };

export default function Root() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [guest, setGuest] = useState(() => { try { return localStorage.getItem("rb-guest") === "1"; } catch { return false; } });
  const [fb, setFb] = useState(undefined);
  const [id, setId] = useState(route);

  useEffect(() => watchAuth((u) => setFb(u ? { uid: u.uid, displayName: u.displayName, email: u.email, photoURL: u.photoURL } : null)), []);
  useEffect(() => { const f = () => setId(route()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  useEffect(() => setUser(fb === undefined ? undefined : fb || (guest ? GUEST : null)), [fb, guest]);

  const goDash = () => { location.hash = "#/"; };
  const open = (rid) => { location.hash = "#/edit/" + rid; };
  const startGuest = () => { try { localStorage.setItem("rb-guest", "1"); } catch {} setGuest(true); };
  const signOut = async () => {
    try { localStorage.removeItem("rb-guest"); } catch {}
    setGuest(false); goDash();
    try { await logout(); } catch {}
  };

  if (user === undefined) return <div className="boot">Loading…</div>;
  if (!user) return <AuthScreen onGuest={startGuest} />;
  const entry = id && listResumes(user.uid).find((r) => r.id === id);
  if (entry)
    return <App key={user.uid + id} uid={user.uid} rid={id} title={displayTitle(entry)} storageKey={docKey(user.uid, id)} onBack={goDash} />;
  return <Dashboard key={user.uid} user={user} onOpen={open} onSignOut={signOut} />;
}
