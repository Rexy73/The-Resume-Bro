import { initializeApp } from "firebase/app";
import {
  getAuth, onAuthStateChanged, signInWithPopup, GoogleAuthProvider, GithubAuthProvider,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile,
  sendPasswordResetEmail, signOut,
} from "firebase/auth";
import { firebaseConfig } from "./firebaseConfig.js";

export const configured = !!firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith("YOUR_");
const app = configured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;

export const watchAuth = (cb) => (auth ? onAuthStateChanged(auth, cb) : (cb(null), () => {}));
export const loginGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const loginGithub = () => signInWithPopup(auth, new GithubAuthProvider());
export const loginEmail = (email, pw) => signInWithEmailAndPassword(auth, email, pw);
export const signupEmail = async (name, email, pw) => {
  const c = await createUserWithEmailAndPassword(auth, email, pw);
  if (name) await updateProfile(c.user, { displayName: name });
  return c;
};
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const logout = () => (auth ? signOut(auth) : Promise.resolve());

export function friendlyError(e) {
  const c = (e && e.code) || "";
  const map = {
    "auth/invalid-email": "That email address doesn't look right.",
    "auth/missing-password": "Enter your password.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/email-already-in-use": "An account with this email already exists. Try logging in instead.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/wrong-password": "Wrong email or password.",
    "auth/user-not-found": "Wrong email or password.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/network-request-failed": "Network problem. Check your connection and try again.",
    "auth/popup-blocked": "Your browser blocked the sign-in popup. Allow popups for this site and try again.",
    "auth/unauthorized-domain": "This site's domain isn't allowed yet. Add it under Firebase → Authentication → Settings → Authorized domains.",
    "auth/operation-not-allowed": "This sign-in method isn't turned on in Firebase yet (Authentication → Sign-in method).",
    "auth/account-exists-with-different-credential": "That email is already registered with a different sign-in method. Use the original method (for example Google) to log in.",
  };
  if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return "";
  return map[c] || "Something went wrong. Please try again.";
}
