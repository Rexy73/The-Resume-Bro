import Logo from "./Logo.jsx";
import { useState } from "react";
import { configured, loginGoogle, loginGithub, loginEmail, signupEmail, resetPassword, friendlyError } from "./firebase.js";

const Google = () => (<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>);
const Github = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z"/></svg>);

export default function AuthScreen({ onGuest }) {
  const [mode, setMode] = useState("login"); // login | signup
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [pw, setPw] = useState("");
  const [show, setShow] = useState(false), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [info, setInfo] = useState("");
  const signup = mode === "signup";

  const run = async (label, fn) => {
    setErr(""); setInfo(""); setBusy(label);
    try { await fn(); } catch (e) { setErr(friendlyError(e)); }
    setBusy("");
  };
  const submit = (e) => {
    e.preventDefault();
    if (!email.trim()) return setErr("Enter your email address.");
    if (signup && !name.trim()) return setErr("Enter your name.");
    if (pw.length < 6) return setErr("Password must be at least 6 characters.");
    run("email", () => (signup ? signupEmail(name.trim(), email.trim(), pw) : loginEmail(email.trim(), pw)));
  };
  const forgot = () => {
    if (!email.trim()) return setErr("Type your email above first, then click “Forgot password”.");
    run("reset", async () => { await resetPassword(email.trim()); setInfo("If an account exists for that email, a reset link is on its way."); });
  };
  const off = !configured || !!busy;

  return (
    <div className="auth">
      <aside className="auth-brand">
        <Logo big />
        <div className="brand-name">The Resume Bro</div>
        <h1>Build a resume that gets past the ATS.</h1>
        <ul>
          <li><b>Drag &amp; drop editor</b> Design it like in Figma, or import your old resume.</li>
          <li><b>Live ATS score</b> See what to fix while you type.</li>
          <li><b>Tailor to a job</b> Match the skills a posting asks for.</li>
        </ul>
        <p>Your resumes stay in your browser.</p>
      </aside>

      <main className="auth-main">
        <form className="auth-card" onSubmit={submit} noValidate>
          <h2>{signup ? "Create your account" : "Welcome back"}</h2>
          <p className="mu">{signup ? "Save your resumes and come back to them anytime." : "Log in to open your dashboard."}</p>

          {!configured && (
            <div className="warn setup"><b>Sign-in isn’t set up yet.</b> Add your Firebase keys to <code>src/firebaseConfig.js</code> to turn on Google, GitHub and email login. Until then you can continue as a guest.</div>
          )}

          <div className="soc">
            <button type="button" disabled={off} onClick={() => run("google", loginGoogle)} title="Sign in with your Google account"><Google /> {busy === "google" ? "Opening Google…" : "Continue with Google"}</button>
            <button type="button" disabled={off} onClick={() => run("github", loginGithub)} title="Sign in with your GitHub account"><Github /> {busy === "github" ? "Opening GitHub…" : "Continue with GitHub"}</button>
          </div>
          <div className="or"><span>or use email</span></div>

          {signup && <label className="fld"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" disabled={off} /></label>}
          <label className="fld"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" disabled={off} /></label>
          <label className="fld"><span>Password</span>
            <div className="pw"><input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={signup ? "new-password" : "current-password"} placeholder="At least 6 characters" disabled={off} />
              <button type="button" onClick={() => setShow(!show)} title={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button></div></label>

          {!signup && <button type="button" className="lnk" onClick={forgot} disabled={off}>Forgot password?</button>}
          {err && <p className="msg err" role="alert">{err}</p>}
          {info && <p className="msg ok" role="status">{info}</p>}

          <button className="go" type="submit" disabled={off}>{busy === "email" ? "Please wait…" : signup ? "Sign up" : "Log in"}</button>

          <p className="sw">{signup ? "Already have an account?" : "New here?"}{" "}
            <button type="button" className="lnk" onClick={() => { setMode(signup ? "login" : "signup"); setErr(""); setInfo(""); }}>{signup ? "Log in" : "Create an account"}</button></p>
          <p className="sw"><button type="button" className="lnk" onClick={onGuest} title="Use the app without an account. Your resumes stay on this device only.">Continue as guest</button></p>
        </form>
      </main>
    </div>
  );
}
