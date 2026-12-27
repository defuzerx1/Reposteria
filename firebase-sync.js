import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const googleProvider = new GoogleAuthProvider();

const PASTRY_DOC_REF = doc(db, "apps", "pastry_app", "data", "reposteria");

let unsubscribeSnapshot = null;
let isApplyingRemote = false;
let currentUser = null;
let pendingOnRemoteData = null;

function setSyncBadge(text, colorClass) {
  const el = document.getElementById("firebaseSyncStatus");
  if (!el) return;
  el.textContent = text;
  el.className = `text-[11px] text-center ${colorClass}`;
}

function updateAuthUI(user) {
  const headerBtn = document.getElementById("authHeaderBtn");
  const panelBtn = document.getElementById("authPanelBtn");
  const authEmailEl = document.getElementById("authUserEmail");

  if (user) {
    const label = user.email || "Cuenta activa";
    if (headerBtn) {
      headerBtn.textContent = "Cuenta";
      headerBtn.className = "text-xs font-medium px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/25 transition";
    }
    if (panelBtn) {
      panelBtn.textContent = "Cerrar sesión";
      panelBtn.className = "w-full py-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/30 text-xs font-bold";
      panelBtn.onclick = () => window.PastryFirebase.logout();
    }
    if (authEmailEl) {
      authEmailEl.textContent = `Sesión iniciada: ${label}`;
      authEmailEl.className = "text-[11px] text-emerald-300 text-center";
    }
  } else {
    if (headerBtn) {
      headerBtn.textContent = "Login";
      headerBtn.className = "text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#b18afc] text-[#05191f] hover:opacity-90 transition";
    }
    if (panelBtn) {
      panelBtn.textContent = "Iniciar sesión para sincronizar";
      panelBtn.className = "w-full py-2 rounded-xl bg-[#b18afc] text-[#05191f] text-xs font-bold";
      panelBtn.onclick = () => {
        const modal = document.getElementById("loginModal");
        if (modal) modal.classList.remove("hidden");
      };
    }
    if (authEmailEl) {
      authEmailEl.textContent = "No has iniciado sesión (solo guardado local)";
      authEmailEl.className = "text-[11px] text-amber-300 text-center";
    }
  }
}

export async function pushPastryToCloud(snapshot) {
  if (!auth.currentUser) {
    setSyncBadge("Inicia sesión para sincronizar con Firebase", "text-amber-300");
    return;
  }
  if (isApplyingRemote) return;
  const payload = {
    app: "pastry_app",
    namespace: "reposteria",
    clients: Array.isArray(snapshot.clients) ? snapshot.clients : [],
    ingredients: Array.isArray(snapshot.ingredients) ? snapshot.ingredients : [],
    recipes: Array.isArray(snapshot.recipes) ? snapshot.recipes : [],
    products: Array.isArray(snapshot.products) ? snapshot.products : [],
    transactions: Array.isArray(snapshot.transactions) ? snapshot.transactions : [],
    orders: Array.isArray(snapshot.orders) ? snapshot.orders : [],
    sheetsUrl: snapshot.sheetsUrl || "",
    updatedAt: serverTimestamp()
  };

  try {
    setSyncBadge("Guardando en Firebase...", "text-[#80ffff]");
    await setDoc(PASTRY_DOC_REF, payload, { merge: true });
    setSyncBadge("Sincronizado con Firebase ✔", "text-emerald-300");
  } catch (err) {
    console.error("Firebase push error:", err);
    setSyncBadge("Error al guardar en Firebase (guardado local)", "text-rose-300");
  }
}

export async function pullPastryFromCloud() {
  if (!auth.currentUser) return null;
  try {
    const snap = await getDoc(PASTRY_DOC_REF);
    if (snap.exists()) return snap.data();
    return null;
  } catch (err) {
    console.error("Firebase pull error:", err);
    return null;
  }
}

function attachRealtimeListener() {
  if (unsubscribeSnapshot) {
    unsubscribeSnapshot();
    unsubscribeSnapshot = null;
  }
  if (!auth.currentUser || typeof pendingOnRemoteData !== "function") return;

  unsubscribeSnapshot = onSnapshot(
    PASTRY_DOC_REF,
    (snap) => {
      if (!snap.exists()) {
        setSyncBadge("Firebase conectado (sin datos remotos aún)", "text-[#80ffff]");
        return;
      }
      const data = snap.data();
      isApplyingRemote = true;
      try {
        pendingOnRemoteData(data);
        setSyncBadge("Firebase en tiempo real activo ✔", "text-emerald-300");
      } finally {
        setTimeout(() => { isApplyingRemote = false; }, 120);
      }
    },
    (err) => {
      console.error("Firebase snapshot error:", err);
      setSyncBadge("Sin permisos o sin conexión a Firestore", "text-amber-300");
    }
  );
}

export function startPastryRealtimeSync(onRemoteData) {
  pendingOnRemoteData = onRemoteData;
  if (auth.currentUser) attachRealtimeListener();
}

async function loginWithGoogle() {
  const errEl = document.getElementById("loginErrorMsg");
  if (errEl) errEl.classList.add("hidden");
  try {
    await signInWithPopup(auth, googleProvider);
    if (typeof window.closeModal === "function") window.closeModal("loginModal");
    if (typeof showToast === "function") showToast("Sesión iniciada ✔");
  } catch (err) {
    console.error("Google login error:", err);
    if (errEl) {
      errEl.textContent = err.message || "No se pudo iniciar sesión con Google.";
      errEl.classList.remove("hidden");
    }
  }
}

async function loginWithEmail(email, password) {
  const errEl = document.getElementById("loginErrorMsg");
  if (errEl) errEl.classList.add("hidden");
  try {
    await signInWithEmailAndPassword(auth, email, password);
    if (typeof window.closeModal === "function") window.closeModal("loginModal");
    if (typeof showToast === "function") showToast("Sesión iniciada ✔");
  } catch (err) {
    console.error("Email login error:", err);
    if (errEl) {
      errEl.textContent = "Correo o contraseña incorrectos.";
      errEl.classList.remove("hidden");
    }
  }
}

async function logoutUser() {
  if (unsubscribeSnapshot) {
    unsubscribeSnapshot();
    unsubscribeSnapshot = null;
  }
  await signOut(auth);
  if (typeof showToast === "function") showToast("Sesión cerrada");
}

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  updateAuthUI(user);
  if (user) {
    setSyncBadge("Conectando con Firestore...", "text-[#80ffff]");
    attachRealtimeListener();
  } else {
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }
    setSyncBadge("Inicia sesión para sincronizar con Firebase", "text-amber-300");
  }
});

window.PastryFirebase = {
  push: pushPastryToCloud,
  pull: pullPastryFromCloud,
  startRealtime: startPastryRealtimeSync,
  loginWithGoogle,
  loginWithEmail,
  logout: logoutUser,
  getUser: () => currentUser,
  docPath: "apps/pastry_app/data/reposteria"
};
