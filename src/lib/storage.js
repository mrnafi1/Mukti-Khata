import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";

// Mimics the window.storage(key, value, shared) API the app already expects,
// but backs it with a per-user Firestore document instead of Claude's sandbox storage.
// `shared` is ignored here since this app has no cross-user shared data yet —
// every document lives under users/{uid}/data/{key}.
export function makeFirestoreStorage(uid) {
  return {
    async get(key) {
      const ref = doc(db, "users", uid, "data", key);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error("not-found");
      const data = snap.data();
      return { key, value: data.value, shared: false };
    },
    async set(key, value) {
      const ref = doc(db, "users", uid, "data", key);
      await setDoc(ref, { value, updatedAt: Date.now() });
      return { key, value, shared: false };
    },
    async delete(key) {
      const ref = doc(db, "users", uid, "data", key);
      await deleteDoc(ref);
      return { key, deleted: true, shared: false };
    },
    async list(prefix) {
      const colRef = collection(db, "users", uid, "data");
      const snaps = await getDocs(colRef);
      const keys = snaps.docs.map((d) => d.id).filter((k) => !prefix || k.startsWith(prefix));
      return { keys, prefix, shared: false };
    },
  };
}
