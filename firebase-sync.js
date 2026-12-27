// Pastry App - Sincronización en tiempo real con Firebase Auth + Firestore (sin Google Sheets)
import { initializeApp, getApps, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signOut as fbSignOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const FIREBASE_CONFIG_KEY = 'pastry_app_firebase_config_v1';
const STORAGE_KEY = 'pastry_app_state_v1';

let appInstance = null;
let authInstance = null;
let dbInstance = null;
let currentUser = null;
let unsubscribeDoc = null;
let unsubscribeAuth = null;

function setSyncStatus(text, isError = false) {
  const el = document.getElementById('firebaseSyncStatus');
  if (!el) return;
  el.textContent = text;
  el.className = isError ? 'text-[11px] text-rose-400 text-center' : 'text-[11px] text-emerald-300 text-center';
}

function updateAuthUI(user) {
  const emailEl = document.getElementById('authUserEmail');
  const headerBtn = document.getElementById('authHeaderBtn');
  const panelBtn = document.getElementById('authPanelBtn');
  if (user) {
    if (emailEl) {
      emailEl.textContent = `Conectado: ${user.email || user.uid}`;
      emailEl.className = 'text-[11px] text-emerald-300 text-center';
    }
    if (headerBtn) headerBtn.textContent = 'Salir';
    if (panelBtn) panelBtn.textContent = 'Cerrar sesión';
  } else {
    if (emailEl) {
      emailEl.textContent = 'No has iniciado sesión (solo guardado local)';
      emailEl.className = 'text-[11px] text-amber-300 text-center';
    }
    if (headerBtn) headerBtn.textContent = 'Login';
    if (panelBtn) panelBtn.textContent = 'Iniciar sesión';
  }
}

async function disconnect() {
  if (unsubscribeDoc) { unsubscribeDoc(); unsubscribeDoc = null; }
  if (unsubscribeAuth) { unsubscribeAuth(); unsubscribeAuth = null; }
  currentUser = null;
  updateAuthUI(null);
  setSyncStatus('Firebase desconectado', false);
  for (const app of getApps()) {
    await deleteApp(app);
  }
  appInstance = null;
  authInstance = null;
  dbInstance = null;
}

function init(config) {
  if (!config?.apiKey || !config?.projectId) {
    setSyncStatus('Configura Firebase para sincronizar en la nube', false);
    return;
  }
  disconnect().then(() => {
    appInstance = initializeApp(config, 'pastry_app');
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    setSyncStatus('Firebase listo · Esperando sesión', false);

    unsubscribeAuth = onAuthStateChanged(authInstance, (user) => {
      currentUser = user;
      updateAuthUI(user);
      if (unsubscribeDoc) { unsubscribeDoc(); unsubscribeDoc = null; }
      if (!user) return;

      const userDocRef = doc(dbInstance, 'users', user.uid, 'pastry_app', 'state');
      setSyncStatus('Sincronizando con Firestore...', false);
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
  });
}

async function pushState(stateObj, showFeedback = false) {
  if (!dbInstance || !currentUser) {
    if (showFeedback) window.showToast?.('Inicia sesión en Firebase para sincronizar');
    return;
  }
  try {
    const userDocRef = doc(dbInstance, 'users', currentUser.uid, 'pastry_app', 'state');
    await setDoc(userDocRef, stateObj, { merge: true });
    setSyncStatus(`Sincronizado · ${new Date().toLocaleTimeString('es-VE')}`, false);
    if (showFeedback) window.showToast?.('Estado guardado en Firebase');
  } catch (err) {
    console.error(err);
    setSyncStatus('Error al sincronizar con Firestore', true);
    if (showFeedback) window.showToast?.('Error al sincronizar');
  }
}

async function signInWithGoogle() {
  const errEl = document.getElementById('loginErrorMsg');
  try {
    if (errEl) errEl.classList.add('hidden');
    await signInWithPopup(authInstance, new GoogleAuthProvider());
    window.closeModal?.('loginModal');
  } catch (err) {
    if (errEl) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
  }
}

async function signInWithEmail(email, password) {
  const errEl = document.getElementById('loginErrorMsg');
  try {
    if (errEl) errEl.classList.add('hidden');
    await signInWithEmailAndPassword(authInstance, email, password);
    window.closeModal?.('loginModal');
  } catch (err) {
    if (errEl) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
  }
}

async function signOut() {
  if (!authInstance) return;
  await fbSignOut(authInstance);
}

window.pastryFirebaseSync = {
  get currentUser() { return currentUser; },
  init,
  disconnect,
  pushState,
  signInWithGoogle,
  signInWithEmail,
  signOut
};

const savedCfgRaw = localStorage.getItem(FIREBASE_CONFIG_KEY);
if (savedCfgRaw) {
  try {
    init(JSON.parse(savedCfgRaw));
  } catch {
    setSyncStatus('Configuración Firebase corrupta', true);
  }
}
