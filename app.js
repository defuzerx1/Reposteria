import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Reemplaza con tu configuración real de Firebase
const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_PROYECTO.firebaseapp.com",
  projectId: "TU_PROYECTO",
  storageBucket: "TU_PROYECTO.appspot.com",
  messagingSenderId: "TU_SENDER_ID",
  appId: "TU_APP_ID",
};

const STORAGE_KEY = "reposteria_pedidos_cache_v1";
const CLIENTES_KEY = "reposteria_clientes_v1";

let pedidosRef = null;
let firebaseActivo = false;

try {
  if (firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("TU_")) {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);
    pedidosRef = collection(db, "pedidos");
    firebaseActivo = true;
  }
} catch (err) {
  console.warn("Firebase no inicializado, usando respaldo local:", err);
}

let pedidos = cargarLocal(STORAGE_KEY, []);
let clientes = cargarLocal(CLIENTES_KEY, ["Ana Rivas", "Carlos", "Rich Mari"]);
let asignacionesDraft = [];
let fechaCursor = new Date();
let filtroFechaDia = null;

// --- Helpers ---
function cargarLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function guardarLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pedidos));
  localStorage.setItem(CLIENTES_KEY, JSON.stringify(clientes));
}

function formatMoney(value) {
  return new Intl.NumberFormat("es-VE", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function getMesYYYYMM(dateObj) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}`;
}

// --- Cálculos estrictos de KPIs, porciones y estimado ---
export function calcularResumen(pedidosLista, mesYYYYMM) {
  let pedidosPorEntregar = 0;
  let pedidosPorCobrar = 0;
  let porcionesPendientesCobro = 0;
  let estimadoVentasMes = 0;
  const pendientesPorDia = {};

  for (const p of pedidosLista) {
    const asignaciones = Array.isArray(p.asignaciones) ? p.asignaciones : [];
    const porcionesSinPagar = asignaciones
      .filter((a) => !a.pagado)
      .reduce((acc, a) => acc + Number(a.porciones || 0), 0);

    if (p.estado !== "entregado") {
      pedidosPorEntregar += 1;
      if (p.fechaEntrega) {
        pendientesPorDia[p.fechaEntrega] = (pendientesPorDia[p.fechaEntrega] || 0) + 1;
      }
    }

    if (p.estado === "entregado" && porcionesSinPagar > 0) {
      pedidosPorCobrar += 1;
      porcionesPendientesCobro += porcionesSinPagar;
    }

    if (p.fechaEntrega && p.fechaEntrega.startsWith(mesYYYYMM)) {
      const asignadas = asignaciones.reduce((acc, a) => acc + Number(a.porciones || 0), 0);
      const basePorciones = asignadas > 0 ? asignadas : Number(p.totalPorciones || 0);
      estimadoVentasMes += basePorciones * Number(p.precioPorcion || 0);
    }
  }

  return {
    pedidosPorEntregar,
    pedidosPorCobrar,
    porcionesPendientesCobro,
    estimadoVentasMes,
    pendientesPorDia,
  };
}

// --- Sincronización en tiempo real con Firebase ---
if (firebaseActivo && pedidosRef) {
  document.getElementById("sync-status").textContent = "Firebase en vivo";
  onSnapshot(query(pedidosRef, orderBy("fechaEntrega", "asc")), (snap) => {
    pedidos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    guardarLocal();
    renderTodo();
  });
}

// --- Pestañas ---
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-selected", "false");
    });
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));

    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// --- Clientes y asignaciones en borrador ---
function renderClientesSelect() {
  const select = document.getElementById("select-cliente");
  select.innerHTML = `<option value="">Selecciona un cliente...</option>`;
  for (const nombre of clientes) {
    const opt = document.createElement("option");
    opt.value = nombre;
    opt.textContent = nombre;
    select.appendChild(opt);
  }
}

function renderAsignacionesDraft() {
  const total = Number(document.getElementById("total-porciones").value || 0);
  const usadas = asignacionesDraft.reduce((s, a) => s + Number(a.porciones || 0), 0);
  const restantes = Math.max(0, total - usadas);

  document.getElementById("resumen-porciones").textContent =
    `Restantes por asignar: ${restantes} / ${total}`;

  const ul = document.getElementById("lista-asignaciones");
  ul.innerHTML = asignacionesDraft
    .map(
      (a, idx) => `
      <li class="chip">
        <span>${a.clienteNombre}: <strong>${a.porciones}</strong> porciones</span>
        <button type="button" data-remove="${idx}" aria-label="Quitar">×</button>
      </li>`
    )
    .join("");

  ul.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      asignacionesDraft.splice(Number(btn.dataset.remove), 1);
      renderAsignacionesDraft();
    });
  });
}

document.getElementById("total-porciones").addEventListener("input", renderAsignacionesDraft);

document.getElementById("btn-agregar-asignacion").addEventListener("click", () => {
  const select = document.getElementById("select-cliente");
  const nuevoInput = document.getElementById("nuevo-cliente-nombre");
  const cant = Number(document.getElementById("porciones-cliente").value || 0);
  const total = Number(document.getElementById("total-porciones").value || 0);

  const nombre = (nuevoInput.value || select.value || "").trim();
  if (!nombre || cant <= 0) return;

  const usadas = asignacionesDraft.reduce((s, a) => s + Number(a.porciones || 0), 0);
  if (usadas + cant > total) {
    alert(`Solo quedan ${total - usadas} porciones disponibles en este pedido.`);
    return;
  }

  if (!clientes.includes(nombre)) {
    clientes.push(nombre);
    guardarLocal();
    renderClientesSelect();
  }

  const existente = asignacionesDraft.find((a) => a.clienteNombre === nombre);
  if (existente) {
    existente.porciones += cant;
  } else {
    asignacionesDraft.push({
      clienteId: nombre.toLowerCase().replace(/\s+/g, "-"),
      clienteNombre: nombre,
      porciones: cant,
      pagado: false,
      fechaPago: null,
    });
  }

  nuevoInput.value = "";
  document.getElementById("porciones-cliente").value = "";
  renderAsignacionesDraft();
});

// --- Guardar pedido ---
document.getElementById("form-pedido").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nuevoPedido = {
    producto: document.getElementById("producto").value.trim(),
    totalPorciones: Number(document.getElementById("total-porciones").value || 1),
    precioPorcion: Number(document.getElementById("precio-porcion").value || 0),
    fechaEntrega: document.getElementById("fecha-entrega").value,
    estado: document.getElementById("estado-pedido").value,
    asignaciones: [...asignacionesDraft],
    creadoEn: new Date().toISOString(),
  };

  if (firebaseActivo && pedidosRef) {
    await addDoc(pedidosRef, { ...nuevoPedido, createdAtServer: serverTimestamp() });
  } else {
    pedidos.push({ id: `local-${Date.now()}`, ...nuevoPedido });
    guardarLocal();
    renderTodo();
  }

  e.target.reset();
  document.getElementById("total-porciones").value = "12";
  asignacionesDraft = [];
  renderAsignacionesDraft();
});

// --- Acciones sobre pedidos existentes ---
async function actualizarPedido(pedidoId, patch) {
  if (firebaseActivo && pedidosRef) {
    await updateDoc(doc(pedidosRef.firestore, "pedidos", pedidoId), patch);
  } else {
    pedidos = pedidos.map((p) => (p.id === pedidoId ? { ...p, ...patch } : p));
    guardarLocal();
    renderTodo();
  }
}

function renderPedidos(resumen) {
  document.getElementById("kpi-por-entregar").textContent = resumen.pedidosPorEntregar;
  document.getElementById("kpi-por-cobrar").textContent = resumen.pedidosPorCobrar;
  document.getElementById("kpi-porciones-deuda").textContent =
    `${resumen.porcionesPendientesCobro} porciones pendientes de cobro`;

  const filtroEstado = document.getElementById("filtro-estado").value;
  const btnLimpiar = document.getElementById("btn-limpiar-fecha");
  btnLimpiar.classList.toggle("hidden", !filtroFechaDia);
  if (filtroFechaDia) {
    btnLimpiar.textContent = `Fecha: ${filtroFechaDia} (Ver todas)`;
  }

  const filtrados = pedidos.filter((p) => {
    if (filtroEstado !== "todos" && p.estado !== filtroEstado) return false;
    if (filtroFechaDia && p.fechaEntrega !== filtroFechaDia) return false;
    return true;
  });

  const cont = document.getElementById("lista-pedidos");
  if (!filtrados.length) {
    cont.innerHTML = `<div class="card"><p class="subtitle">No hay pedidos con este filtro.</p></div>`;
    return;
  }

  cont.innerHTML = filtrados
    .map((p) => {
      const asignaciones = Array.isArray(p.asignaciones) ? p.asignaciones : [];
      const porcionesDeuda = asignaciones
        .filter((a) => !a.pagado)
        .reduce((s, a) => s + Number(a.porciones || 0), 0);

      return `
        <article class="card">
          <div class="pedido-top">
            <div>
              <h3>${p.producto}</h3>
              <small class="subtitle">Entrega: <strong>${p.fechaEntrega || "Sin fecha"}</strong> · ${p.totalPorciones} porciones · ${formatMoney(p.precioPorcion)}/porción</small>
            </div>
            <div class="filters">
              <select class="estado-select" data-id="${p.id}">
                <option value="por_preparar" ${p.estado === "por_preparar" ? "selected" : ""}>Por preparar</option>
                <option value="listo_retirar" ${p.estado === "listo_retirar" ? "selected" : ""}>Listo de retirar</option>
                <option value="entregado" ${p.estado === "entregado" ? "selected" : ""}>Entregado</option>
              </select>
            </div>
          </div>

          <div class="asignaciones-table">
            ${
              asignaciones.length
                ? asignaciones
                    .map(
                      (a, idx) => `
                    <div class="asig-row">
                      <span><strong>${a.clienteNombre}</strong> — ${a.porciones} porciones (${formatMoney(a.porciones * Number(p.precioPorcion || 0))})</span>
                      <button type="button" class="btn-ghost toggle-pago" data-pedido="${p.id}" data-idx="${idx}">
                        ${a.pagado ? '<span class="pill-paid">Pagado (clic para revertir)</span>' : '<span class="pill-due">Marcar pagado</span>'}
                      </button>
                    </div>`
                    )
                    .join("")
                : `<small class="subtitle">Sin clientes asignados aún.</small>`
            }
          </div>

          <div style="margin-top:10px;">
            <small class="${porcionesDeuda > 0 ? "pill-due" : "pill-paid"}">
              Porciones pendientes de cobro en este pedido: ${porcionesDeuda}
            </small>
          </div>
        </article>`;
    })
    .join("");

  cont.querySelectorAll(".estado-select").forEach((sel) => {
    sel.addEventListener("change", () => actualizarPedido(sel.dataset.id, { estado: sel.value }));
  });

  cont.querySelectorAll(".toggle-pago").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const p = pedidos.find((item) => item.id === btn.dataset.pedido);
      if (!p) return;
      const idx = Number(btn.dataset.idx);
      const actualizadas = (p.asignaciones || []).map((a, i) => {
        if (i !== idx) return a;
        const nextPagado = !a.pagado;
        return { ...a, pagado: nextPagado, fechaPago: nextPagado ? new Date().toISOString() : null };
      });
      await actualizarPedido(p.id, { asignaciones: actualizadas });
    });
  });
}

function renderCalendario(resumen) {
  document.getElementById("estimado-mes").textContent = formatMoney(resumen.estimadoVentasMes);

  const year = fechaCursor.getFullYear();
  const month = fechaCursor.getMonth();
  const primerDia = new Date(year, month, 1).getDay();
  const diasEnMes = new Date(year, month + 1, 0).getDate();

  document.getElementById("mes-etiqueta").textContent =
    fechaCursor.toLocaleDateString("es-VE", { month: "long", year: "numeric" });

  const grid = document.getElementById("grid-calendario");
  grid.innerHTML = "";

  for (let i = 0; i < primerDia; i++) {
    grid.innerHTML += `<div class="cal-cell empty"></div>`;
  }

  for (let d = 1; d <= diasEnMes; d++) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const pend = resumen.pendientesPorDia[key] || 0;
    const selected = filtroFechaDia === key ? "selected" : "";
    grid.innerHTML += `
      <button type="button" class="cal-cell ${pend ? "has-orders" : ""} ${selected}" data-fecha="${key}">
        <strong>${d}</strong>
        ${pend ? `<span class="badge-gold">${pend} pend.</span>` : `<span class="subtitle">0</span>`}
      </button>`;
  }

  grid.querySelectorAll("[data-fecha]").forEach((btn) => {
    btn.addEventListener("click", () => {
      filtroFechaDia = filtroFechaDia === btn.dataset.fecha ? null : btn.dataset.fecha;
      document.querySelector('[data-tab="pedidos"]').click();
      renderTodo();
    });
  });
}

function renderTodo() {
  const resumen = calcularResumen(pedidos, getMesYYYYMM(fechaCursor));
  renderPedidos(resumen);
  renderCalendario(resumen);
}

document.getElementById("filtro-estado").addEventListener("change", renderTodo);
document.getElementById("btn-limpiar-fecha").addEventListener("click", () => {
  filtroFechaDia = null;
  renderTodo();
});

document.getElementById("mes-anterior").addEventListener("click", () => {
  fechaCursor = new Date(fechaCursor.getFullYear(), fechaCursor.getMonth() - 1, 1);
  renderTodo();
});

document.getElementById("mes-siguiente").addEventListener("click", () => {
  fechaCursor = new Date(fechaCursor.getFullYear(), fechaCursor.getMonth() + 1, 1);
  renderTodo();
});

renderClientesSelect();
renderAsignacionesDraft();
renderTodo();
