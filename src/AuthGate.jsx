import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import { auth } from "./firebase";
import { makeFirestoreStorage } from "./lib/storage";

export default function AuthGate({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking, null = signed out
  const [mode, setMode] = useState("login"); // 'login' | 'signup'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        // Wire the same window.storage API the app already talks to,
        // just backed by this user's Firestore document instead.
        window.storage = makeFirestoreStorage(u.uid);
      }
      setUser(u);
    });
    return unsub;
  }, []);

  if (user === undefined) {
    return (
      <div style={styles.page}>
        <div style={styles.spinner} />
      </div>
    );
  }

  if (!user) {
    const submit = async (e) => {
      e.preventDefault();
      setError("");
      setNotice("");
      setBusy(true);
      try {
        if (mode === "login") {
          await signInWithEmailAndPassword(auth, email, password);
        } else {
          await createUserWithEmailAndPassword(auth, email, password);
        }
      } catch (err) {
        setError(readableAuthError(err));
      } finally {
        setBusy(false);
      }
    };

    const forgotPassword = async () => {
      if (!email) { setError("আগে ইমেইল লিখুন, তারপর পাসওয়ার্ড রিসেট করুন।"); return; }
      try {
        await sendPasswordResetEmail(auth, email);
        setNotice("পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে।");
        setError("");
      } catch (err) {
        setError(readableAuthError(err));
      }
    };

    return (
      <div style={styles.page}>
        <form style={styles.card} onSubmit={submit}>
          <div style={styles.title}>মুক্তিখাতা</div>
          <div style={styles.subtitle}>{mode === "login" ? "আপনার হিসাবে লগইন করুন" : "নতুন অ্যাকাউন্ট তৈরি করুন"}</div>

          <input
            style={styles.input}
            type="email"
            required
            placeholder="ইমেইল"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            style={styles.input}
            type="password"
            required
            minLength={6}
            placeholder="পাসওয়ার্ড (কমপক্ষে ৬ ক্যারেক্টার)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && <div style={styles.error}>{error}</div>}
          {notice && <div style={styles.notice}>{notice}</div>}

          <button style={styles.primaryBtn} type="submit" disabled={busy}>
            {busy ? "অপেক্ষা করুন..." : mode === "login" ? "লগইন করুন" : "অ্যাকাউন্ট তৈরি করুন"}
          </button>

          <button
            style={styles.linkBtn}
            type="button"
            onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); setNotice(""); }}
          >
            {mode === "login" ? "নতুন? অ্যাকাউন্ট তৈরি করুন" : "আগে থেকে অ্যাকাউন্ট আছে? লগইন করুন"}
          </button>

          {mode === "login" && (
            <button style={styles.linkBtnSmall} type="button" onClick={forgotPassword}>
              পাসওয়ার্ড ভুলে গেছেন?
            </button>
          )}
        </form>
      </div>
    );
  }

  return (
    <>
      {children}
      <button style={styles.signOutBtn} onClick={() => signOut(auth)} title="লগআউট">
        লগআউট
      </button>
    </>
  );
}

function readableAuthError(err) {
  const code = err?.code || "";
  if (code.includes("email-already-in-use")) return "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট আছে — লগইন করুন।";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) return "ইমেইল বা পাসওয়ার্ড ভুল।";
  if (code.includes("weak-password")) return "পাসওয়ার্ড কমপক্ষে ৬ ক্যারেক্টার হতে হবে।";
  if (code.includes("invalid-email")) return "সঠিক ইমেইল লিখুন।";
  return "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন।";
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#081716",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "'Hind Siliguri', sans-serif",
    padding: 20,
    boxSizing: "border-box",
  },
  spinner: {
    width: 28, height: 28, borderRadius: "50%",
    border: "3px solid #2E4E4A", borderTopColor: "#C9A24B",
    animation: "spin 0.8s linear infinite",
  },
  card: {
    width: "100%", maxWidth: 360, background: "#0F2926", border: "1px solid #245049",
    borderRadius: 18, padding: 26, boxSizing: "border-box",
  },
  title: { fontSize: 24, color: "#F2ECD9", fontWeight: 700, textAlign: "center" },
  subtitle: { fontSize: 13, color: "#8FB3AC", textAlign: "center", marginTop: 4, marginBottom: 20 },
  input: {
    width: "100%", background: "#0A211E", border: "1px solid #245049", color: "#F2ECD9",
    borderRadius: 10, padding: "11px 12px", fontSize: 14, marginBottom: 10, boxSizing: "border-box",
  },
  error: { color: "#E17A6B", fontSize: 12.5, marginBottom: 10 },
  notice: { color: "#6FE0B5", fontSize: 12.5, marginBottom: 10 },
  primaryBtn: {
    width: "100%", background: "linear-gradient(180deg, #DDB967, #C9A24B)", color: "#10251F",
    border: "none", borderRadius: 12, padding: "12px 0", fontWeight: 700, fontSize: 14.5, cursor: "pointer",
  },
  linkBtn: { width: "100%", background: "none", border: "none", color: "#C9A24B", fontSize: 13, marginTop: 14, cursor: "pointer" },
  linkBtnSmall: { width: "100%", background: "none", border: "none", color: "#8FB3AC", fontSize: 12, marginTop: 6, cursor: "pointer" },
  signOutBtn: {
    position: "fixed", top: 14, right: 14,
    background: "#163732", border: "1px solid #26504A", color: "#CFE3DE", fontSize: 11.5,
    padding: "6px 14px", borderRadius: 999, cursor: "pointer", zIndex: 50, opacity: 0.9,
  },
};
