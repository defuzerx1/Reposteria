// Pastry App - SDK 13.5.1 Firebase Auth (correo/contraseña) + Firestore
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as fbSignOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const STORAGE_KEY = "pastry_app_state_v1";

const firebaseConfig = {
  apiKey: "AIzaSyCludPaU4HuUIYTRLmim3ojP9gG94XfGJI",
  authDomain: "reposteria-app-c2672.firebaseapp.com",
  projectId: "reposteria-app-c2672",
  storageBucket: "reposteria-app-c2672.firebasestorage.app",
  messagingSenderId: "404985895282",
  appId: "1:404985895282:web:722634c63893aceb0c25eb"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let unsubscribeDoc = null;

function setSyncStatus(text, isError = false) {
  const el = document.getElementById("firebaseSyncStatus");
  if (!el) return;
  el.textContent = text;
  el.className = isError ? "text-[11px] text-rose-400 text-center" : "text-[11px] text-emerald-300 text-center";
}

function updateAuthUI(user) {
  const emailEl = document.getElementById("authUserEmail");
  const headerBtn = document.getElementById("authHeaderBtn");
  const panelBtn = document.getElementById("authPanelBtn");
  if (user) {
    if (emailEl) {
      emailEl.textContent = `Conectado: ${user.email || user.uid}`;
      emailEl.className = "text-[11px] text-emerald-300 text-center";
    }
    if (headerBtn) headerBtn.textContent = "Cerrar sesión";
    if (panelBtn) panelBtn.textContent = "Cerrar sesión";
  } else {
    if (emailEl) {
      emailEl.textContent = "No has iniciado sesión (solo guardado local)";
      emailEl.className = "text-[11px] text-amber-300 text-center";
    }
    if (headerBtn) headerBtn.textContent = "Iniciar sesión";
    if (panelBtn) panelBtn.textContent = "Iniciar sesión";
  }
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  updateAuthUI(user);
  if (unsubscribeDoc) {
    unsubscribeDoc();
    unsubscribeDoc = null;
  }
  if (!user) {
    setSyncStatus("Sesión cerrada · Guardado local activo", false);
    return;
  }

  const userDocRef = doc(db, "users", user.uid, "pastry_app", "state");
  setSyncStatus("Sincronizando con Firestore...", false);
  unsubscribeDoc = onSnapshot(userDocRef, (snap) => {
    if (!snap.exists()) return;
    const remote = snap.data();
    if (!remote?.updatedAt) return;
    const localRaw = localStorage.getItem(STORAGE_KEY);
    const local = localRaw ? JSON.parse(localRaw) : null;
    if (!local?.updatedAt || new Date(remote.updatedAt) > new Date(local.updatedAt)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remote));
      window.location.reload();
    }
  });
});

async function pushState(stateObj, showFeedback = false) {
  if (!currentUser) {
    if (showFeedback) window.showToast?.("Inicia sesión con correo y contraseña para sincronizar");
    return;
  }
  try {
    const userDocRef = doc(db, "users", currentUser.uid, "pastry_app", "state");
    await setDoc(userDocRef, stateObj, { merge: true });
    setSyncStatus(`Sincronizado · ${new Date().toLocaleTimeString("es-VE")}`, false);
    if (showFeedback) window.showToast?.("Sincronizado con Firebase");
  } catch (err) {
    console.error(err);
    setSyncStatus("Error al sincronizar con Firestore", true);
    if (showFeedback) window.showToast?.("Error al sincronizar");
  }
}

async function signInWithEmail(email, password) {
  const errEl = document.getElementById("loginErrorMsg");
  try {
    if (errEl) errEl.classList.add("hidden");
    await signInWithEmailAndPassword(auth, email, password);
    window.closeModal?.("loginModal");
    window.showToast?.("Sesión iniciada");
  } catch (err) {
    if (errEl) {
      errEl.textContent = err?.message || "No se pudo iniciar sesión";
      errEl.classList.remove("hidden");
    }
  }
}

async function signOut() {
  await fbSignOut(auth);
  window.showToast?.("Sesión cerrada");
}

window.pastryFirebaseSync = {
  get currentUser() { return currentUser; },
  pushState,
  signInWithEmail,
  signOut
};
