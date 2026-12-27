import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

export const firebaseConfig = {
    apiKey: "AIzaSyClbs2uhF3I8-wHGRzgDR5xhpsb-15N4YI",
    authDomain: "registro-disenos.firebaseapp.com",
    projectId: "registro-disenos",
    storageBucket: "registro-disenos.firebasestorage.app",
    messagingSenderId: "20636473348",
    appId: "1:20636473348:web:eda4a1e8edf309120afd51"
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

let currentUser = null;

export function getCurrentUser() {
    return currentUser;
}

export async function loginWithEmail(email, password) {
    const cleanEmail = String(email || "").trim();
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    return cred.user;
}

export async function logoutFirebase() {
    await signOut(auth);
}

function updateAuthUI(user) {
    const emailEl = document.getElementById("authUserEmail");
    const badgeEl = document.getElementById("authStatusBadge");
    const loginBtn = document.getElementById("authOpenLoginBtn");
    const logoutBtn = document.getElementById("authLogoutBtn");
    const syncBtn = document.getElementById("btnSyncNow");

    if (user) {
        if (emailEl) emailEl.textContent = user.email || "Sesión activa";
        if (badgeEl) {
            badgeEl.textContent = "Conectado";
            badgeEl.className = "px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30";
        }
        if (loginBtn) loginBtn.classList.add("hidden");
        if (logoutBtn) logoutBtn.classList.remove("hidden");
        if (syncBtn) syncBtn.disabled = false;
    } else {
        if (emailEl) emailEl.textContent = "Sin sesión iniciada (solo local)";
        if (badgeEl) {
            badgeEl.textContent = "Desconectado";
            badgeEl.className = "px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-700 text-slate-300 border border-slate-600";
        }
        if (loginBtn) loginBtn.classList.remove("hidden");
        if (logoutBtn) logoutBtn.classList.add("hidden");
        if (syncBtn) syncBtn.disabled = true;
    }
}

onAuthStateChanged(auth, (user) => {
    currentUser = user;
    updateAuthUI(user);
    window.dispatchEvent(new CustomEvent("firebase-auth-change", { detail: { user } }));
});

window.openAuthModal = function() {
    const errEl = document.getElementById("authErrorMsg");
    if (errEl) {
        errEl.textContent = "";
        errEl.classList.add("hidden");
    }
    const modal = document.getElementById("firebaseAuthModal");
    if (modal) modal.classList.remove("hidden");
};

window.submitAuthLogin = async function(e) {
    e.preventDefault();
    const emailInput = document.getElementById("authEmailInput");
    const passInput = document.getElementById("authPasswordInput");
    const submitBtn = document.getElementById("authSubmitBtn");
    const errEl = document.getElementById("authErrorMsg");

    if (errEl) {
        errEl.textContent = "";
        errEl.classList.add("hidden");
    }
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Entrando...";
    }

    try {
        await loginWithEmail(emailInput.value, passInput.value);
        if (passInput) passInput.value = "";
        window.closeModal("firebaseAuthModal");
        if (typeof window.showToast === "function") window.showToast("Sesión iniciada en Firebase");
    } catch (err) {
        let msg = "No se pudo iniciar sesión.";
        if (err && err.code === "auth/invalid-credential") msg = "Correo o contraseña incorrectos.";
        else if (err && err.code === "auth/too-many-requests") msg = "Demasiados intentos. Espera un momento.";
        else if (err && err.code === "auth/network-request-failed") msg = "Sin conexión a internet.";
        if (errEl) {
            errEl.textContent = msg;
            errEl.classList.remove("hidden");
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Iniciar sesión";
        }
    }
};

window.logoutFirebaseAuth = async function() {
    try {
        await logoutFirebase();
        if (typeof window.showToast === "function") window.showToast("Sesión cerrada");
    } catch (err) {
        if (typeof window.showToast === "function") window.showToast("Error al cerrar sesión");
    }
};
