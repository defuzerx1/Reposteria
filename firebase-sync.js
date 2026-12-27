import { firebaseApp, getCurrentUser } from "./firebase-auth.js";
import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

export const db = getFirestore(firebaseApp);

let unsubscribeSnapshot = null;
let suppressNextRemote = false;

function getStateDocRef(uid) {
    return doc(db, "usuarios", uid, "state", "main");
}

function setSyncStatus(text, tone) {
    const el = document.getElementById("syncStatus");
    if (!el) return;
    el.classList.remove("hidden");
    el.textContent = text;
    const tones = {
        info: "text-[11px] text-slate-400 text-center",
        ok: "text-[11px] text-emerald-400 text-center",
        warn: "text-[11px] text-amber-400 text-center",
        err: "text-[11px] text-rose-400 text-center"
    };
    el.className = tones[tone] || tones.info;
}

export async function pushStateToFirebase(snapshot) {
    const user = getCurrentUser();
    if (!user) {
        setSyncStatus("Inicia sesión para sincronizar con Firestore.", "warn");
        return false;
    }

    setSyncStatus("Guardando en Firebase...", "info");
    try {
        suppressNextRemote = true;
        await setDoc(
            getStateDocRef(user.uid),
            {
                clients: snapshot.clients || [],
                products: snapshot.products || [],
                transactions: snapshot.transactions || [],
                updatedAt: serverTimestamp()
            },
            { merge: true }
        );
        setSyncStatus("Sincronizado con Firebase Firestore ✔", "ok");
        return true;
    } catch (err) {
        suppressNextRemote = false;
        setSyncStatus("Error al guardar en Firestore. Revisa reglas/conexión.", "err");
        return false;
    }
}

export async function pullStateFromFirebase() {
    const user = getCurrentUser();
    if (!user) return null;
    const snap = await getDoc(getStateDocRef(user.uid));
    return snap.exists() ? snap.data() : null;
}

export function startRealtimeSync(uid) {
    stopRealtimeSync();
    const ref = getStateDocRef(uid);

    unsubscribeSnapshot = onSnapshot(
        ref,
        (snap) => {
            if (suppressNextRemote) {
                suppressNextRemote = false;
                return;
            }
            if (!snap.exists()) {
                if (typeof window.getAppStateSnapshot === "function") {
                    pushStateToFirebase(window.getAppStateSnapshot());
                }
                return;
            }
            const data = snap.data();
            if (typeof window.applyRemoteState === "function") {
                window.applyRemoteState(data);
                setSyncStatus("En vivo con Firebase Firestore ✔", "ok");
            }
        },
        () => {
            setSyncStatus("No se pudo escuchar cambios en Firestore.", "err");
        }
    );
}

export function stopRealtimeSync() {
    if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
    }
}

window.syncWithFirebase = async function() {
    const user = getCurrentUser();
    if (!user) {
        if (typeof window.openAuthModal === "function") window.openAuthModal();
        return;
    }
    const btn = document.getElementById("btnSyncNow");
    if (btn) btn.disabled = true;
    try {
        if (typeof window.getAppStateSnapshot === "function") {
            const ok = await pushStateToFirebase(window.getAppStateSnapshot());
            if (ok && typeof window.showToast === "function") {
                window.showToast("Sincronizado con Firebase");
            }
        }
    } finally {
        if (btn) btn.disabled = false;
    }
};

window.addEventListener("firebase-auth-change", (ev) => {
    const user = ev.detail && ev.detail.user;
    if (user) {
        startRealtimeSync(user.uid);
    } else {
        stopRealtimeSync();
    }
});
