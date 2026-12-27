const STORAGE_KEY = 'pastry_app_registro_v2';

const CLIENT_COLORS = [
    { id: 'violet', label: 'Lila', dot: 'bg-[#b18afc]', ring: 'ring-[#b18afc]/35', border: 'border-l-[#b18afc]', bg: 'bg-[#b18afc]/15', text: 'text-[#b18afc]' },
    { id: 'aqua', label: 'Aqua', dot: 'bg-[#80ffff]', ring: 'ring-[#80ffff]/35', border: 'border-l-[#80ffff]', bg: 'bg-[#80ffff]/15', text: 'text-[#80ffff]' },
    { id: 'emerald', label: 'Esmeralda', dot: 'bg-emerald-400', ring: 'ring-emerald-500/30', border: 'border-l-emerald-400', bg: 'bg-emerald-500/15', text: 'text-emerald-400' },
    { id: 'amber', label: 'Ámbar', dot: 'bg-amber-400', ring: 'ring-amber-500/30', border: 'border-l-amber-400', bg: 'bg-amber-500/15', text: 'text-amber-400' },
    { id: 'rose', label: 'Rosa', dot: 'bg-rose-400', ring: 'ring-rose-500/30', border: 'border-l-rose-400', bg: 'bg-rose-500/15', text: 'text-rose-400' },
    { id: 'sky', label: 'Celeste', dot: 'bg-sky-400', ring: 'ring-sky-500/30', border: 'border-l-sky-400', bg: 'bg-sky-500/15', text: 'text-sky-400' }
];

const DEFAULT_INGREDIENTS = [
    { id: 'ing_aceitunas', name: 'Aceitunas', amount: 200, unit: 'g', price: 1.50 },
    { id: 'ing_pasas', name: 'Pasas', amount: 100, unit: 'g', price: 0.70 },
    { id: 'ing_tocineta', name: 'Tocineta', amount: 100, unit: 'g', price: 1.10 },
    { id: 'ing_agua', name: 'Agua', amount: 1000, unit: 'ml', price: 0.00 },
    { id: 'ing_sal', name: 'Sal', amount: 1000, unit: 'g', price: 0.60 },
    { id: 'ing_huevos', name: 'Huevos', amount: 12, unit: 'und', price: 2.40 },
    { id: 'ing_jamon', name: 'Jamón Ahumado', amount: 1000, unit: 'g', price: 7.50 },
    { id: 'ing_harina', name: 'Harina de trigo', amount: 1000, unit: 'g', price: 1.40 },
    { id: 'ing_margarina', name: 'Margarina 250g', amount: 250, unit: 'g', price: 1.00 },
    { id: 'ing_azucar', name: 'Azúcar', amount: 1000, unit: 'g', price: 1.50 },
    { id: 'ing_levadura', name: 'Levadura', amount: 100, unit: 'g', price: 1.25 }
];

const DEFAULT_RECIPES = [
    {
        id: 'r_pan_jamon',
        name: 'Pan de Jamón Grande',
        portions: 2,
        pricePerPortion: 10.00,
        steps: [
            {
                id: 'st_relleno',
                name: 'Relleno',
                items: [
                    { ingredientId: 'ing_aceitunas', qty: 200 },
                    { ingredientId: 'ing_pasas', qty: 100 },
                    { ingredientId: 'ing_tocineta', qty: 100 },
                    { ingredientId: 'ing_jamon', qty: 400 }
                ]
            },
            {
                id: 'st_masa',
                name: 'Masa',
                items: [
                    { ingredientId: 'ing_agua', qty: 260 },
                    { ingredientId: 'ing_sal', qty: 10 },
                    { ingredientId: 'ing_huevos', qty: 2 },
                    { ingredientId: 'ing_harina', qty: 700 },
                    { ingredientId: 'ing_margarina', qty: 100 },
                    { ingredientId: 'ing_azucar', qty: 60 },
                    { ingredientId: 'ing_levadura', qty: 8 }
                ]
            }
        ]
    }
];

const DEFAULT_CLIENTS = [
    { id: 'c1', name: 'Cliente Mostrador', phone: '0414-0000000', color: 'violet' }
];

const DEFAULT_TRANSACTIONS = [
    {
        id: 't1',
        date: new Date().toISOString().split('T')[0],
        clientId: 'c1',
        type: 'debt',
        status: 'completed',
        title: 'Pan de Jamón Grande',
        qty: 1,
        amount: 10,
        note: 'Pedido inicial de ejemplo'
    }
];

const ORDER_STATUSES = [
    { id: 'por_preparar', label: 'Por preparar' },
    { id: 'listo_retirar', label: 'Listo de retirar' },
    { id: 'entregado', label: 'Entregado' }
];

let memoryStore = null;
let state = {
    clients: [],
    ingredients: [],
    recipes: [],
    products: [],
    transactions: [],
    orders: [],
    sheetsUrl: '',
    historyFilter: 'all',
    historyWeekOffset: 0
};
let activeClientDetailId = null;
let pendingDelete = null;
let draftRecipeSteps = [];
let activeBatchRecipeId = null;

// Estado para pedidos por porciones y calendario
let draftOrderSplits = [];
let calendarCursor = new Date();
let selectedCalendarDate = null;

function getClientColor(colorId) {
    return CLIENT_COLORS.find(c => c.id === colorId) || CLIENT_COLORS[0];
}

function safeStorageGet() {
    try { return window.localStorage.getItem(STORAGE_KEY); } catch (e) { return memoryStore; }
}

function safeStorageSet(val) {
    memoryStore = val;
    try { window.localStorage.setItem(STORAGE_KEY, val); } catch (e) {}
}

function normalizeOrderStatus(status) {
    if (status === 'por_preparar' || status === 'listo_retirar' || status === 'entregado') return status;
    if (status === 'completed') return 'entregado';
    return 'por_preparar';
}

function loadState() {
    try {
        const raw = safeStorageGet();
        if (raw) {
            const parsed = JSON.parse(raw);
            state.clients = Array.isArray(parsed.clients) ? parsed.clients : DEFAULT_CLIENTS.map(x => ({ ...x }));
            state.ingredients = Array.isArray(parsed.ingredients) && parsed.ingredients.length ? parsed.ingredients : DEFAULT_INGREDIENTS.map(x => ({ ...x }));
            state.recipes = Array.isArray(parsed.recipes) ? parsed.recipes : DEFAULT_RECIPES.map(x => JSON.parse(JSON.stringify(x)));
            state.products = Array.isArray(parsed.products) ? parsed.products : [];
            state.transactions = Array.isArray(parsed.transactions) ? parsed.transactions : DEFAULT_TRANSACTIONS.map(x => ({ ...x }));
            state.orders = Array.isArray(parsed.orders) ? parsed.orders : [];
            state.sheetsUrl = parsed.sheetsUrl || '';
        } else {
            state.clients = DEFAULT_CLIENTS.map(x => ({ ...x }));
            state.ingredients = DEFAULT_INGREDIENTS.map(x => ({ ...x }));
            state.recipes = DEFAULT_RECIPES.map(x => JSON.parse(JSON.stringify(x)));
            state.products = [];
            state.transactions = DEFAULT_TRANSACTIONS.map(x => ({ ...x }));
            state.orders = [];
            saveState();
        }
    } catch (e) {
        state.clients = DEFAULT_CLIENTS.map(x => ({ ...x }));
        state.ingredients = DEFAULT_INGREDIENTS.map(x => ({ ...x }));
        state.recipes = DEFAULT_RECIPES.map(x => JSON.parse(JSON.stringify(x)));
        state.transactions = DEFAULT_TRANSACTIONS.map(x => ({ ...x }));
        state.orders = [];
    }
    const urlInput = document.getElementById('sheetsUrlInput');
    if (urlInput) urlInput.value = state.sheetsUrl;
}

function getStateSnapshot() {
    return {
        clients: state.clients,
        ingredients: state.ingredients,
        recipes: state.recipes,
        products: state.recipes.map(r => ({ id: r.id, name: r.name, category: 'Receta', price: Number(r.pricePerPortion || 0) })),
        transactions: state.transactions,
        orders: state.orders,
        sheetsUrl: state.sheetsUrl
    };
}

function saveState(options = {}) {
    const snap = getStateSnapshot();
    safeStorageSet(JSON.stringify(snap));
    if (!options.skipCloud && window.PastryFirebase && typeof window.PastryFirebase.push === 'function') {
        clearTimeout(window._fbPushTimer);
        window._fbPushTimer = setTimeout(() => {
            window.PastryFirebase.push(snap);
        }, 350);
    }
}

window.applyRemotePastryState = function(remoteData) {
    if (!remoteData) return;
    const nextSnapshot = {
        clients: Array.isArray(remoteData.clients) ? remoteData.clients : state.clients,
        ingredients: Array.isArray(remoteData.ingredients) ? remoteData.ingredients : state.ingredients,
        recipes: Array.isArray(remoteData.recipes) ? remoteData.recipes : state.recipes,
        products: Array.isArray(remoteData.products) ? remoteData.products : state.products,
        transactions: Array.isArray(remoteData.transactions) ? remoteData.transactions : state.transactions,
        orders: Array.isArray(remoteData.orders) ? remoteData.orders : state.orders,
        sheetsUrl: remoteData.sheetsUrl !== undefined ? remoteData.sheetsUrl : state.sheetsUrl
    };
    const nextRaw = JSON.stringify(nextSnapshot);
    if (nextRaw === safeStorageGet()) return;

    state.clients = nextSnapshot.clients;
    state.ingredients = nextSnapshot.ingredients;
    state.recipes = nextSnapshot.recipes;
    state.products = nextSnapshot.products;
    state.transactions = nextSnapshot.transactions;
    state.orders = nextSnapshot.orders;
    state.sheetsUrl = nextSnapshot.sheetsUrl;

    const urlInput = document.getElementById('sheetsUrlInput');
    if (urlInput) urlInput.value = state.sheetsUrl;

    saveState({ skipCloud: true });
    renderAll();
};

function formatUSD(num) {
    return '$' + Number(num || 0).toFixed(2);
}

function formatQty(num) {
    const n = Number(num || 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

function getIngredientById(id) {
    return state.ingredients.find(i => i.id === id) || null;
}

function getIngredientUnitCost(ing) {
    if (!ing || !Number(ing.amount)) return 0;
    return Number(ing.price || 0) / Number(ing.amount);
}

function computeRecipeBatchCostFromSteps(steps) {
    let total = 0;
    (steps || []).forEach(step => {
        (step.items || []).forEach(item => {
            const ing = getIngredientById(item.ingredientId);
            if (ing) {
                total += getIngredientUnitCost(ing) * Number(item.qty || 0);
            }
        });
    });
    return total;
}

function computeRecipeBatchCost(recipe) {
    return computeRecipeBatchCostFromSteps(recipe?.steps || []);
}

function isDesignCompleted(tx) {
    return (tx.status || 'completed') === 'completed';
}

function getTxAmountForBalance(tx) {
    const amt = Number(tx.amount || 0);
    if (tx.type === 'payment') return -amt;
    if (tx.type === 'debt') return isDesignCompleted(tx) ? amt : 0;
    return 0;
}

function getOrderPendingPortions(order) {
    const splits = Array.isArray(order.splits) ? order.splits : [];
    return splits.filter(s => !s.paid).reduce((sum, s) => sum + Number(s.portions || 0), 0);
}

function getClientStats(clientId) {
    let billed = 0, paid = 0, inProgress = 0, pendingPortions = 0;
    state.transactions.forEach(t => {
        if (t.clientId === clientId) {
            const amt = Number(t.amount || 0);
            if (t.type === 'debt') {
                if (isDesignCompleted(t)) billed += amt;
                else inProgress += amt;
            }
            if (t.type === 'payment') paid += amt;
        }
    });
    (state.orders || []).forEach(o => {
        const status = normalizeOrderStatus(o.status);
        (o.splits || []).forEach(s => {
            if (s.clientId === clientId && !s.paid) {
                const p = Number(s.portions || 0);
                if (status === 'entregado') {
                    pendingPortions += p;
                    billed += p * Number(o.pricePerPortion || 0);
                }
            }
        });
    });
    return { billed, paid, inProgress, pending: billed - paid, pendingPortions };
}

window.closeModal = function(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
};

window.openTab = function(tabName) {
    document.querySelectorAll('.tab-view').forEach(s => s.classList.add('hidden'));
    const target = document.getElementById('tab-' + tabName);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('text-[#80ffff]');
        btn.classList.add('text-slate-400');
    });
    const activeBtn = document.getElementById('nav-' + tabName);
    if (activeBtn) {
        activeBtn.classList.add('text-[#80ffff]');
        activeBtn.classList.remove('text-slate-400');
    }
    renderAll();
};

function renderAll() {
    renderHome();
    renderClients();
    renderHistory();
    renderRecipes();
    renderIngredients();
    renderOrdersTab();
    renderCalendarTab();
}

function parseDateLocal(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
}

function formatShortDate(dateObj) {
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${dateObj.getDate()} ${months[dateObj.getMonth()]}`;
}

function getWeekBounds(offset) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    start.setDate(start.getDate() - start.getDay() + (offset * 7));
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
}

function renderHome() {
    let totalBilled = 0, totalPaid = 0;
    state.transactions.forEach(t => {
        const amt = Number(t.amount || 0);
        if (t.type === 'debt' && isDesignCompleted(t)) totalBilled += amt;
        if (t.type === 'payment') totalPaid += amt;
    });

    const orders = state.orders || [];
    let ordersToDeliver = 0;
    let ordersToCollect = 0;
    let unpaidPortions = 0;

    orders.forEach(o => {
        const st = normalizeOrderStatus(o.status);
        const pendingP = getOrderPendingPortions(o);
        if (st !== 'entregado') ordersToDeliver += 1;
        if (st === 'entregado' && pendingP > 0) {
            ordersToCollect += 1;
            unpaidPortions += pendingP;
            totalBilled += pendingP * Number(o.pricePerPortion || 0);
        }
    });

    const elDeliver = document.getElementById('homeOrdersToDeliver');
    const elCollect = document.getElementById('homeOrdersToCollect');
    const elPortions = document.getElementById('homeUnpaidPortions');
    if (elDeliver) elDeliver.textContent = String(ordersToDeliver);
    if (elCollect) elCollect.textContent = String(ordersToCollect);
    if (elPortions) elPortions.textContent = `${unpaidPortions} porcion${unpaidPortions === 1 ? '' : 'es'} sin cobrar`;

    document.getElementById('kpiBilled').textContent = formatUSD(totalBilled);
    document.getElementById('kpiPaid').textContent = formatUSD(totalPaid);
    document.getElementById('kpiPending').textContent = formatUSD(totalBilled - totalPaid);

    const pendingClients = state.clients
        .map(c => ({ ...c, ...getClientStats(c.id) }))
        .filter(c => c.pending > 0.009 || c.pendingPortions > 0)
        .sort((a, b) => b.pending - a.pending);

    const inProgressDesigns = state.transactions.filter(t => t.type === 'debt' && !isDesignCompleted(t));
    const pendingOrdersCount = orders.filter(o => normalizeOrderStatus(o.status) !== 'entregado').length;
    const totalTasks = inProgressDesigns.length + pendingOrdersCount;
    document.getElementById('homeInProgressCount').textContent = `${totalTasks} tarea${totalTasks === 1 ? '' : 's'}`;
    document.getElementById('uncollectedBadge').textContent = `${pendingClients.length} por cobrar`;

    const inProgressContainer = document.getElementById('homeInProgressList');
    const combinedCards = [];

    orders.filter(o => normalizeOrderStatus(o.status) !== 'entregado').forEach((o, i) => {
        const stLabel = ORDER_STATUSES.find(s => s.id === normalizeOrderStatus(o.status))?.label || 'Por preparar';
        const totalAmt = Number(o.totalPortions || 0) * Number(o.pricePerPortion || 0);
        combinedCards.push(`
            <div onclick="openTab('orders')" class="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#0b2730] border border-[#80ffff]/30 border-l-4 border-l-[#80ffff] cursor-pointer">
                <div class="min-w-0 pr-3">
                    <div class="flex items-center gap-2">
                        <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#80ffff]/15 text-[#80ffff] border border-[#80ffff]/30 shrink-0">P#${i + 1}</span>
                        <p class="text-xs font-semibold text-white truncate">${escapeHtml(o.title)} <span class="text-[#b18afc] font-normal">(${o.totalPortions} porc.)</span></p>
                    </div>
                    <p class="text-[11px] text-slate-400 truncate mt-0.5">${escapeHtml(stLabel)} · Entrega: ${escapeHtml(o.deliveryDate || 'Sin fecha')}</p>
                </div>
                <span class="text-xs font-bold text-[#80ffff] shrink-0">${formatUSD(totalAmt)}</span>
            </div>
        `);
    });

    inProgressDesigns.forEach((t, i) => {
        const cObj = Object.fromEntries(state.clients.map(c => [c.id, c]))[t.clientId];
        const col = cObj ? getClientColor(cObj.color) : CLIENT_COLORS[0];
        combinedCards.push(`
            <div class="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#0b2730] border border-slate-700/60 border-l-4 ${col.border}">
                <div class="min-w-0 pr-3">
                    <div class="flex items-center gap-2">
                        <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#b18afc]/15 text-[#b18afc] border border-[#b18afc]/30 shrink-0">#${i + 1}</span>
                        <p class="text-xs font-semibold text-white truncate">${escapeHtml(t.title || 'Pedido')}${t.qty > 1 ? ` <span class="text-[#80ffff] font-normal">x${t.qty}</span>` : ''}</p>
                    </div>
                    <p class="text-[11px] text-slate-400 truncate mt-0.5">${escapeHtml(cObj ? cObj.name : 'Cliente eliminado')} · ${t.date}</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span class="text-xs font-bold text-[#80ffff]">${formatUSD(t.amount)}</span>
                    <button type="button" onclick="event.stopPropagation(); toggleDesignStatus('${t.id}')" class="px-2 py-1 rounded-lg text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Entregar</button>
                </div>
            </div>
        `);
    });

    if (combinedCards.length === 0) {
        inProgressContainer.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-4 text-center text-xs text-slate-400">No hay pedidos en preparación.</div>`;
    } else {
        inProgressContainer.innerHTML = combinedCards.join('');
    }

    const container = document.getElementById('homePendingList');
    if (pendingClients.length === 0) {
        container.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-6 text-center text-xs text-slate-400">¡Todo al día! Ningún cliente tiene saldo pendiente.</div>`;
        return;
    }
    container.innerHTML = pendingClients.map(c => {
        const col = getClientColor(c.color);
        return `
            <div onclick="openClientDetail('${c.id}')" class="flex items-center justify-between p-3.5 rounded-2xl bg-[#0b2730] border border-slate-700/60 border-l-4 ${col.border} cursor-pointer">
                <div class="flex items-center gap-2.5 min-w-0 pr-3">
                    <span class="w-2.5 h-2.5 rounded-full ${col.dot} shrink-0"></span>
                    <div class="min-w-0">
                        <p class="text-sm font-semibold text-white truncate">${escapeHtml(c.name)}</p>
                        <p class="text-[11px] text-slate-400">Porciones sin pagar: <strong class="text-[#80ffff]">${c.pendingPortions}</strong> · Abonado: ${formatUSD(c.paid)}</p>
                    </div>
                </div>
                <div class="text-right shrink-0">
                    <span class="text-sm font-bold text-[#b18afc] block">${formatUSD(c.pending)}</span>
                    <span class="text-[10px] text-slate-400">Debe</span>
                </div>
            </div>
        `;
    }).join('');
}

// --- Pestaña Pedidos por Porciones ---
window.openOrderModal = function(presetDate) {
    const cSelect = document.getElementById('orderClientSelect');
    if (cSelect) {
        cSelect.innerHTML = state.clients.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    }
    const rSelect = document.getElementById('orderRecipeSelect');
    if (rSelect) {
        rSelect.innerHTML = `<option value="">Personalizado / Manual</option>` + state.recipes.map(r =>
            `<option value="${r.id}" data-portions="${r.portions}" data-price="${r.pricePerPortion}">${escapeHtml(r.name)} (${r.portions} porc.)</option>`
        ).join('');
    }
    document.getElementById('orderTitleInput').value = '';
    document.getElementById('orderTotalPortionsInput').value = 12;
    document.getElementById('orderPricePerPortionInput').value = '2.50';
    document.getElementById('orderDeliveryDateInput').value = presetDate || selectedCalendarDate || new Date().toISOString().split('T')[0];
    document.getElementById('orderStatusInput').value = 'por_preparar';
    document.getElementById('orderSplitPortionsInput').value = 4;
    draftOrderSplits = [];
    renderOrderSplitsDraft();
    document.getElementById('orderModal').classList.remove('hidden');
};

window.onOrderRecipeChange = function() {
    const sel = document.getElementById('orderRecipeSelect');
    const opt = sel?.options[sel.selectedIndex];
    if (!opt || !opt.value) return;
    const r = state.recipes.find(x => x.id === opt.value);
    if (!r) return;
    document.getElementById('orderTitleInput').value = r.name;
    document.getElementById('orderTotalPortionsInput').value = Number(r.portions || 12);
    document.getElementById('orderPricePerPortionInput').value = Number(r.pricePerPortion || 0).toFixed(2);
    renderOrderSplitsDraft();
};

window.addOrderSplitDraft = function() {
    const cSelect = document.getElementById('orderClientSelect');
    const clientId = cSelect?.value;
    const client = state.clients.find(c => c.id === clientId);
    const total = Math.max(1, Number(document.getElementById('orderTotalPortionsInput').value || 1));
    const portions = Math.max(1, Number(document.getElementById('orderSplitPortionsInput').value || 0));
    if (!client || portions <= 0) return;

    const used = draftOrderSplits.reduce((s, x) => s + Number(x.portions || 0), 0);
    if (used + portions > total) {
        showToast(`Solo quedan ${total - used} porciones por asignar`);
        return;
    }

    const existing = draftOrderSplits.find(x => x.clientId === clientId);
    if (existing) {
        existing.portions += portions;
    } else {
        draftOrderSplits.push({
            clientId: client.id,
            clientName: client.name,
            portions,
            paid: false
        });
    }
    renderOrderSplitsDraft();
};

window.removeOrderSplitDraft = function(idx) {
    draftOrderSplits.splice(idx, 1);
    renderOrderSplitsDraft();
};

function renderOrderSplitsDraft() {
    const total = Math.max(1, Number(document.getElementById('orderTotalPortionsInput')?.value || 12));
    const used = draftOrderSplits.reduce((s, x) => s + Number(x.portions || 0), 0);
    const rem = Math.max(0, total - used);
    const label = document.getElementById('orderRemainingPortionsLabel');
    if (label) label.textContent = `Restantes por asignar: ${rem} / ${total}`;

    const list = document.getElementById('orderSplitsDraftList');
    if (!list) return;
    if (!draftOrderSplits.length) {
        list.innerHTML = `<p class="text-[11px] text-slate-400">Asigna qué clientes llevarán porciones de este pedido.</p>`;
        return;
    }
    list.innerHTML = draftOrderSplits.map((s, idx) => `
        <div class="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[#0b2730] border border-slate-700/70 text-xs">
            <span class="text-white font-medium">${escapeHtml(s.clientName)} · <strong class="text-[#80ffff]">${s.portions} porc.</strong></span>
            <button type="button" onclick="removeOrderSplitDraft(${idx})" class="text-rose-400 font-bold px-1.5">×</button>
        </div>
    `).join('');
}

window.saveOrder = function(e) {
    e.preventDefault();
    const title = document.getElementById('orderTitleInput').value.trim();
    const totalPortions = Math.max(1, Number(document.getElementById('orderTotalPortionsInput').value || 1));
    const pricePerPortion = Math.max(0, Number(document.getElementById('orderPricePerPortionInput').value || 0));
    const deliveryDate = document.getElementById('orderDeliveryDateInput').value || new Date().toISOString().split('T')[0];
    const status = normalizeOrderStatus(document.getElementById('orderStatusInput').value);
    if (!title) return;

    state.orders.push({
        id: 'ord_' + Date.now(),
        title,
        totalPortions,
        pricePerPortion,
        deliveryDate,
        status,
        splits: draftOrderSplits.map(s => ({ ...s, paid: Boolean(s.paid) })),
        createdAt: new Date().toISOString()
    });
    saveState();
    closeModal('orderModal');
    renderAll();
    showToast('Pedido guardado y sincronizado');
};

window.updateOrderStatus = function(orderId, nextStatus) {
    const idx = state.orders.findIndex(o => o.id === orderId);
    if (idx < 0) return;
    state.orders[idx] = { ...state.orders[idx], status: normalizeOrderStatus(nextStatus) };
    saveState();
    renderAll();
    showToast('Estado actualizado');
};

window.toggleOrderSplitPaid = function(orderId, splitIdx) {
    const idx = state.orders.findIndex(o => o.id === orderId);
    if (idx < 0) return;
    const splits = (state.orders[idx].splits || []).map((s, i) => i === splitIdx ? { ...s, paid: !s.paid } : s);
    state.orders[idx] = { ...state.orders[idx], splits };
    saveState();
    renderAll();
    showToast('Estado de pago actualizado');
};

window.deleteOrder = function(orderId) {
    state.orders = state.orders.filter(o => o.id !== orderId);
    saveState();
    renderAll();
    showToast('Pedido eliminado');
};

window.renderOrdersTab = function() {
    const container = document.getElementById('ordersList');
    if (!container) return;
    const statusFilter = document.getElementById('ordersStatusFilter')?.value || 'all';
    const filtered = (state.orders || []).filter(o => {
        if (statusFilter !== 'all' && normalizeOrderStatus(o.status) !== statusFilter) return false;
        if (selectedCalendarDate && o.deliveryDate !== selectedCalendarDate) return false;
        return true;
    });

    const badge = document.getElementById('ordersDateFilterBadge');
    if (badge) {
        if (selectedCalendarDate) {
            badge.textContent = `Fecha: ${selectedCalendarDate} (limpiar)`;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    }

    if (!filtered.length) {
        container.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-6 text-center text-xs text-slate-400">No hay pedidos por porciones con este filtro.</div>`;
        return;
    }

    container.innerHTML = filtered.map(o => {
        const st = normalizeOrderStatus(o.status);
        const pendingP = getOrderPendingPortions(o);
        const splits = Array.isArray(o.splits) ? o.splits : [];
        return `
            <div class="rounded-2xl bg-[#0b2730] border border-slate-700/70 p-4 space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                    <div>
                        <h3 class="text-sm font-bold text-white">${escapeHtml(o.title)}</h3>
                        <p class="text-[11px] text-slate-400">Entrega: <strong class="text-[#80ffff]">${escapeHtml(o.deliveryDate || '-')}</strong> · ${o.totalPortions} porciones · ${formatUSD(o.pricePerPortion)}/porc.</p>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <select onchange="updateOrderStatus('${o.id}', this.value)" class="rounded-lg bg-[#05191f] border border-slate-700 px-2 py-1 text-[11px] text-white">
                            ${ORDER_STATUSES.map(s => `<option value="${s.id}" ${st === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
                        </select>
                        <button type="button" onclick="deleteOrder('${o.id}')" class="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-[11px] font-bold">×</button>
                    </div>
                </div>
                <div class="space-y-1.5">
                    ${splits.length ? splits.map((s, sIdx) => `
                        <div class="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#05191f] border border-slate-800 text-xs">
                            <span class="text-slate-200"><strong>${escapeHtml(s.clientName)}</strong> · ${s.portions} porc. (${formatUSD(Number(s.portions || 0) * Number(o.pricePerPortion || 0))})</span>
                            <button type="button" onclick="toggleOrderSplitPaid('${o.id}', ${sIdx})" class="px-2 py-0.5 rounded-lg text-[10px] font-semibold border ${s.paid ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-[#b18afc]/15 text-[#b18afc] border-[#b18afc]/35'}">${s.paid ? 'Pagado' : 'Pendiente cobro'}</button>
                        </div>
                    `).join('') : `<p class="text-[11px] text-slate-500">Sin reparto de clientes.</p>`}
                </div>
                <p class="text-[11px] ${pendingP > 0 ? 'text-[#b18afc]' : 'text-emerald-300'} font-semibold">Porciones pendientes de cobro: ${pendingP}</p>
            </div>
        `;
    }).join('');
};

window.clearCalendarDateFilter = function() {
    selectedCalendarDate = null;
    renderAll();
};

// --- Pestaña Calendario ---
window.changeCalendarMonth = function(delta) {
    calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + delta, 1);
    renderCalendarTab();
};

window.renderCalendarTab = function() {
    const grid = document.getElementById('calendarGrid');
    if (!grid) return;

    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;

    const labelEl = document.getElementById('calendarMonthLabel');
    if (labelEl) {
        labelEl.textContent = calendarCursor.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' });
    }

    let estimatedSales = 0;
    const pendingByDay = {};

    (state.orders || []).forEach(o => {
        if (o.deliveryDate && o.deliveryDate.startsWith(prefix)) {
            const splits = Array.isArray(o.splits) ? o.splits : [];
            const assignedPortions = splits.reduce((s, x) => s + Number(x.portions || 0), 0);
            const base = assignedPortions > 0 ? assignedPortions : Number(o.totalPortions || 0);
            estimatedSales += base * Number(o.pricePerPortion || 0);
            if (normalizeOrderStatus(o.status) !== 'entregado') {
                pendingByDay[o.deliveryDate] = (pendingByDay[o.deliveryDate] || 0) + 1;
            }
        }
    });

    const estEl = document.getElementById('calendarEstimatedSales');
    if (estEl) estEl.textContent = formatUSD(estimatedSales);

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDay; i++) {
        cells.push(`<div class="h-14 rounded-xl bg-[#05191f]/30"></div>`);
    }
    for (let d = 1; d <= daysInMonth; d++) {
        const key = `${prefix}-${String(d).padStart(2, '0')}`;
        const pending = pendingByDay[key] || 0;
        const active = selectedCalendarDate === key ? 'ring-2 ring-[#80ffff]' : '';
        cells.push(`
            <button type="button" onclick="selectCalendarDay('${key}')" class="h-14 rounded-xl bg-[#0b2730] border ${pending ? 'border-[#b18afc]/60' : 'border-slate-800'} ${active} p-1.5 flex flex-col justify-between items-start text-left">
                <span class="text-xs font-bold text-white">${d}</span>
                ${pending ? `<span class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#b18afc]/20 text-[#b18afc]">${pending} pend.</span>` : `<span class="text-[10px] text-slate-500">0</span>`}
            </button>
        `);
    }
    grid.innerHTML = cells.join('');
};

window.selectCalendarDay = function(dateKey) {
    selectedCalendarDate = selectedCalendarDate === dateKey ? null : dateKey;
    openTab('orders');
};

window.renderClients = function() {
    const query = (document.getElementById('clientSearch').value || '').toLowerCase();
    const list = state.clients
        .filter(c => c.name.toLowerCase().includes(query) || (c.phone || '').toLowerCase().includes(query))
        .map(c => ({ ...c, ...getClientStats(c.id) }));

    const container = document.getElementById('clientsList');
    if (list.length === 0) {
        container.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-6 text-center text-xs text-slate-400">No se encontraron clientes.</div>`;
        return;
    }
    container.innerHTML = list.map(c => {
        const col = getClientColor(c.color);
        const isOwing = c.pending > 0.009 || c.pendingPortions > 0;
        const badgeColor = isOwing ? 'text-[#b18afc] bg-[#b18afc]/15 border-[#b18afc]/35' : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20';
        return `
            <div onclick="openClientDetail('${c.id}')" class="flex items-center justify-between p-3.5 rounded-2xl bg-[#0b2730] border border-slate-700/60 border-l-4 ${col.border} cursor-pointer">
                <div class="min-w-0 pr-2">
                    <p class="text-sm font-semibold text-white truncate">${escapeHtml(c.name)}</p>
                    <p class="text-[11px] text-slate-400 truncate">${escapeHtml(c.phone || 'Sin teléfono')}${c.pendingPortions ? ` · ${c.pendingPortions} porc. por cobrar` : ''}</p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <span class="px-2 py-1 rounded-xl text-[11px] font-semibold border ${badgeColor}">${isOwing ? 'Debe ' + formatUSD(c.pending) : 'Al día'}</span>
                    <button type="button" onclick="event.stopPropagation(); openClientModal('${c.id}')" class="p-1.5 rounded-lg bg-[#05191f] text-[#80ffff]">✎</button>
                    <button type="button" onclick="event.stopPropagation(); askDeleteClient('${c.id}')" class="p-1.5 rounded-lg bg-rose-500/10 text-rose-400">🗑</button>
                </div>
            </div>
        `;
    }).join('');
};

window.renderIngredients = function() {
    const query = (document.getElementById('ingredientSearch')?.value || '').toLowerCase();
    const list = state.ingredients.filter(i => i.name.toLowerCase().includes(query));
    const container = document.getElementById('ingredientsList');
    if (!container) return;

    if (list.length === 0) {
        container.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-6 text-center text-xs text-slate-400">Agrega tus materias primas aquí.</div>`;
        return;
    }

    container.innerHTML = list.map(ing => {
        const unitCost = getIngredientUnitCost(ing);
        return `
            <div class="flex items-center justify-between p-3.5 rounded-2xl bg-[#0b2730] border border-slate-700/60">
                <div class="min-w-0 pr-2">
                    <p class="text-sm font-semibold text-white truncate">${escapeHtml(ing.name)}</p>
                    <p class="text-[11px] text-slate-400">${formatQty(ing.amount)}${escapeHtml(ing.unit)} · <span class="text-[#80ffff]">${formatUSD(unitCost)}/${escapeHtml(ing.unit)}</span></p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span class="text-sm font-bold text-[#e8d58f] mr-1">${formatUSD(ing.price)}</span>
                    <button type="button" onclick="openIngredientModal('${ing.id}')" class="px-2.5 py-1.5 rounded-lg bg-[#05191f] text-[#80ffff] text-xs font-semibold">Editar</button>
                    <button type="button" onclick="askDeleteIngredient('${ing.id}')" class="w-8 h-8 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-bold">×</button>
                </div>
            </div>
        `;
    }).join('');
};

window.renderRecipes = function() {
    const container = document.getElementById('recipesList');
    if (!container) return;

    if (state.recipes.length === 0) {
        container.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-6 text-center text-xs text-slate-400">No hay recetas creadas. Pulsa "+ Agregar".</div>`;
        return;
    }

    container.innerHTML = state.recipes.map(r => {
        const batchCost = computeRecipeBatchCost(r);
        const flatSummary = [];
        (r.steps || []).forEach(step => {
            (step.items || []).forEach(item => {
                const ing = getIngredientById(item.ingredientId);
                if (ing) {
                    flatSummary.push(`${escapeHtml(ing.name)} ${formatQty(item.qty)}${escapeHtml(ing.unit)}`);
                }
            });
        });

        const stepsCount = (r.steps || []).length;
        return `
            <div class="rounded-2xl bg-[#0b2730] border border-[#e8d58f]/25 p-4 space-y-2.5">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <h3 class="text-sm font-bold text-white leading-snug">${escapeHtml(r.name)}</h3>
                        <p class="text-[11px] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span class="font-bold text-white">${r.portions} ${r.portions === 1 ? 'porción' : 'porciones'}</span>
                            <span class="font-bold text-[#e8d58f]">${formatUSD(r.pricePerPortion)}/porc.</span>
                            <span class="text-slate-400">Costo tanda: ${formatUSD(batchCost)}</span>
                        </p>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="openBatchCalcModal('${r.id}')" class="px-2.5 py-1.5 rounded-lg bg-[#163844] text-[#80ffff] border border-[#80ffff]/25 text-[11px] font-semibold">Calcular tanda</button>
                        <button type="button" onclick="openRecipeModal('${r.id}')" class="px-2.5 py-1.5 rounded-lg bg-[#1e293b] text-slate-200 border border-slate-600/40 text-[11px] font-semibold">Editar</button>
                        <button type="button" onclick="askDeleteRecipe('${r.id}')" class="w-7 h-7 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/25 text-xs font-bold">×</button>
                    </div>
                </div>
                <p class="text-[11px] text-slate-400 leading-relaxed">
                    ${flatSummary.length ? flatSummary.join(' · ') : 'Sin insumos asignados todavía.'}
                </p>
                ${stepsCount > 0 ? `<div class="flex flex-wrap gap-1.5 pt-0.5">${(r.steps || []).map(st => `<span class="text-[10px] px-2 py-0.5 rounded-full bg-[#05191f] text-[#b18afc] border border-[#b18afc]/25">${escapeHtml(st.name || 'Paso')} (${(st.items || []).length})</span>`).join('')}</div>` : ''}
            </div>
        `;
    }).join('');
};

window.openIngredientModal = function(id) {
    const ing = id ? getIngredientById(id) : null;
    document.getElementById('ingredientModalTitle').textContent = ing ? 'Editar Insumo' : 'Nuevo Insumo';
    document.getElementById('ingredientIdInput').value = ing ? ing.id : '';
    document.getElementById('ingredientNameInput').value = ing ? ing.name : '';
    document.getElementById('ingredientAmountInput').value = ing ? ing.amount : 1000;
    document.getElementById('ingredientUnitInput').value = ing ? (ing.unit || 'g') : 'g';
    document.getElementById('ingredientPriceInput').value = ing ? ing.price : '';
    document.getElementById('ingredientModal').classList.remove('hidden');
};

window.saveIngredient = function(e) {
    e.preventDefault();
    const id = document.getElementById('ingredientIdInput').value;
    const name = document.getElementById('ingredientNameInput').value.trim();
    const amount = Math.max(0.01, Number(document.getElementById('ingredientAmountInput').value || 1));
    const unit = document.getElementById('ingredientUnitInput').value || 'g';
    const price = Math.max(0, Number(document.getElementById('ingredientPriceInput').value || 0));
    if (!name) return;

    if (id) {
        const idx = state.ingredients.findIndex(x => x.id === id);
        if (idx >= 0) state.ingredients[idx] = { id, name, amount, unit, price };
    } else {
        state.ingredients.push({ id: 'ing_' + Date.now(), name, amount, unit, price });
    }
    saveState();
    closeModal('ingredientModal');
    renderAll();
    showToast('Insumo guardado');
};

window.askDeleteIngredient = function(id) {
    const ing = getIngredientById(id);
    if (!ing) return;
    pendingDelete = { type: 'ingredient', id };
    document.getElementById('confirmDeleteTitle').textContent = 'Eliminar insumo';
    document.getElementById('confirmDeleteMessage').textContent = `¿Eliminar "${ing.name}" del inventario? Se quitará el cálculo de costo en las recetas que lo usen.`;
    document.getElementById('confirmDeleteModal').classList.remove('hidden');
};

window.openRecipeModal = function(id) {
    const r = id ? state.recipes.find(x => x.id === id) : null;
    document.getElementById('recipeModalTitle').textContent = r ? 'Editar Receta' : 'Nueva Receta';
    document.getElementById('recipeIdInput').value = r ? r.id : '';
    document.getElementById('recipeNameInput').value = r ? r.name : '';
    document.getElementById('recipePortionsInput').value = r ? r.portions : 1;
    document.getElementById('recipePriceInput').value = r ? r.pricePerPortion : '';

    if (r && Array.isArray(r.steps) && r.steps.length) {
        draftRecipeSteps = JSON.parse(JSON.stringify(r.steps));
    } else {
        draftRecipeSteps = [
            {
                id: 'st_' + Date.now(),
                name: 'Preparación principal',
                items: state.ingredients.length ? [{ ingredientId: state.ingredients[0].id, qty: 100 }] : []
            }
        ];
    }
    renderRecipeStepsEditor();
    updateRecipeModalLiveCost();
    document.getElementById('recipeModal').classList.remove('hidden');
};

window.addRecipeStepToDraft = function() {
    draftRecipeSteps.push({
        id: 'st_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name: `Paso ${draftRecipeSteps.length + 1}`,
        items: state.ingredients.length ? [{ ingredientId: state.ingredients[0].id, qty: 50 }] : []
    });
    renderRecipeStepsEditor();
    updateRecipeModalLiveCost();
};

window.removeRecipeStepFromDraft = function(stepIdx) {
    draftRecipeSteps.splice(stepIdx, 1);
    renderRecipeStepsEditor();
    updateRecipeModalLiveCost();
};

window.updateDraftStepName = function(stepIdx, val) {
    if (draftRecipeSteps[stepIdx]) draftRecipeSteps[stepIdx].name = val;
};

window.addIngredientToDraftStep = function(stepIdx) {
    if (!state.ingredients.length) {
        showToast('Agrega insumos primero en la pestaña Insumos');
        return;
    }
    draftRecipeSteps[stepIdx].items.push({ ingredientId: state.ingredients[0].id, qty: 50 });
    renderRecipeStepsEditor();
    updateRecipeModalLiveCost();
};

window.removeIngredientFromDraftStep = function(stepIdx, itemIdx) {
    draftRecipeSteps[stepIdx].items.splice(itemIdx, 1);
    renderRecipeStepsEditor();
    updateRecipeModalLiveCost();
};

window.updateDraftStepItem = function(stepIdx, itemIdx, field, val) {
    const item = draftRecipeSteps[stepIdx]?.items[itemIdx];
    if (!item) return;
    if (field === 'ingredientId') {
        item.ingredientId = val;
        renderRecipeStepsEditor();
    } else if (field === 'qty') {
        item.qty = Math.max(0, Number(val || 0));
    }
    updateRecipeModalLiveCost();
};

function renderRecipeStepsEditor() {
    const container = document.getElementById('recipeStepsEditor');
    if (!container) return;

    if (!draftRecipeSteps.length) {
        container.innerHTML = `<div class="rounded-xl bg-[#05191f] border border-slate-800 p-4 text-center text-xs text-slate-400">Añade al menos un paso (ej. Masa, Relleno, Decoración).</div>`;
        return;
    }

    container.innerHTML = draftRecipeSteps.map((step, sIdx) => `
        <div class="rounded-xl bg-[#05191f] border border-[#b18afc]/25 p-3 space-y-2.5">
            <div class="flex items-center gap-2">
                <input type="text" value="${escapeHtml(step.name)}" oninput="updateDraftStepName(${sIdx}, this.value)" placeholder="Nombre del paso (ej. Decoración)" class="flex-1 rounded-lg bg-[#0b2730] border border-slate-700 px-2.5 py-1.5 text-xs font-bold text-[#e8d58f] focus:outline-none focus:border-[#80ffff]">
                <button type="button" onclick="removeRecipeStepFromDraft(${sIdx})" class="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-[11px] font-bold">Quitar</button>
            </div>
            <div class="space-y-2">
                ${(step.items || []).map((item, iIdx) => {
                    const selectedIng = getIngredientById(item.ingredientId);
                    const unit = selectedIng ? selectedIng.unit : '';
                    return `
                        <div class="grid grid-cols-12 gap-1.5 items-center">
                            <select onchange="updateDraftStepItem(${sIdx}, ${iIdx}, 'ingredientId', this.value)" class="col-span-6 rounded-lg bg-[#0b2730] border border-slate-700 px-2 py-1.5 text-[11px] text-white">
                                ${state.ingredients.map(ing => `<option value="${ing.id}" ${ing.id === item.ingredientId ? 'selected' : ''}>${escapeHtml(ing.name)}</option>`).join('')}
                            </select>
                            <input type="number" step="any" min="0" value="${item.qty}" oninput="updateDraftStepItem(${sIdx}, ${iIdx}, 'qty', this.value)" class="col-span-3 rounded-lg bg-[#0b2730] border border-slate-700 px-2 py-1.5 text-[11px] text-[#80ffff] font-bold text-right">
                            <span class="col-span-2 text-[10px] text-slate-400 pl-0.5 truncate">${escapeHtml(unit)}</span>
                            <button type="button" onclick="removeIngredientFromDraftStep(${sIdx}, ${iIdx})" class="col-span-1 text-center text-rose-400 font-bold text-sm">×</button>
                        </div>
                    `;
                }).join('')}
            </div>
            <button type="button" onclick="addIngredientToDraftStep(${sIdx})" class="w-full py-1.5 rounded-lg border border-dashed border-[#80ffff]/35 text-[11px] font-semibold text-[#80ffff] hover:bg-[#80ffff]/5">+ Agregar insumo a este paso</button>
        </div>
    `).join('');
}

window.updateRecipeModalLiveCost = function() {
    const batchCost = computeRecipeBatchCostFromSteps(draftRecipeSteps);
    const portions = Math.max(1, Number(document.getElementById('recipePortionsInput')?.value || 1));
    document.getElementById('recipeLiveBatchCost').textContent = formatUSD(batchCost);
    document.getElementById('recipeLiveUnitCost').textContent = formatUSD(batchCost / portions);
};

window.saveRecipe = function(e) {
    e.preventDefault();
    const id = document.getElementById('recipeIdInput').value;
    const name = document.getElementById('recipeNameInput').value.trim();
    const portions = Math.max(1, Number(document.getElementById('recipePortionsInput').value || 1));
    const pricePerPortion = Math.max(0, Number(document.getElementById('recipePriceInput').value || 0));
    if (!name) return;

    const cleanSteps = draftRecipeSteps.map(st => ({
        id: st.id || ('st_' + Date.now()),
        name: (st.name || 'Paso').trim(),
        items: (st.items || []).filter(it => it.ingredientId && Number(it.qty) > 0)
    }));

    if (id) {
        const idx = state.recipes.findIndex(x => x.id === id);
        if (idx >= 0) state.recipes[idx] = { id, name, portions, pricePerPortion, steps: cleanSteps };
    } else {
        state.recipes.push({ id: 'r_' + Date.now(), name, portions, pricePerPortion, steps: cleanSteps });
    }
    saveState();
    closeModal('recipeModal');
    renderAll();
    showToast('Receta guardada');
};

window.askDeleteRecipe = function(id) {
    const r = state.recipes.find(x => x.id === id);
    if (!r) return;
    pendingDelete = { type: 'recipe', id };
    document.getElementById('confirmDeleteTitle').textContent = 'Eliminar receta';
    document.getElementById('confirmDeleteMessage').textContent = `¿Eliminar la receta "${r.name}"?`;
    document.getElementById('confirmDeleteModal').classList.remove('hidden');
};

window.openBatchCalcModal = function(recipeId) {
    const r = state.recipes.find(x => x.id === recipeId);
    if (!r) return;
    activeBatchRecipeId = recipeId;
    document.getElementById('batchCalcTitle').textContent = r.name;
    document.getElementById('batchCalcSubtitle').textContent = `Receta base: ${r.portions} ${r.portions === 1 ? 'porción' : 'porciones'}`;
    document.getElementById('batchCalcPortions').value = r.portions;
    renderBatchCalcResults();
    document.getElementById('batchCalcModal').classList.remove('hidden');
};

window.renderBatchCalcResults = function() {
    const r = state.recipes.find(x => x.id === activeBatchRecipeId);
    if (!r) return;
    const targetPortions = Math.max(1, Number(document.getElementById('batchCalcPortions').value || r.portions));
    const factor = targetPortions / Math.max(1, Number(r.portions || 1));

    let totalCost = 0;
    const bodyHtml = (r.steps || []).map(step => {
        const itemsHtml = (step.items || []).map(item => {
            const ing = getIngredientById(item.ingredientId);
            if (!ing) return '';
            const scaledQty = Number(item.qty || 0) * factor;
            const cost = getIngredientUnitCost(ing) * scaledQty;
            totalCost += cost;
            return `
                <div class="flex items-center justify-between text-xs py-1 border-b border-slate-800/70 last:border-0">
                    <span class="text-slate-200">${escapeHtml(ing.name)}</span>
                    <div class="text-right">
                        <span class="font-bold text-[#80ffff]">${formatQty(scaledQty)}${escapeHtml(ing.unit)}</span>
                        <span class="text-[10px] text-slate-400 ml-1.5">${formatUSD(cost)}</span>
                    </div>
                </div>
            `;
        }).join('');
        return `
            <div class="rounded-xl bg-[#05191f] border border-slate-800 p-3 space-y-1.5">
                <h4 class="text-xs font-bold text-[#e8d58f] uppercase tracking-wider">${escapeHtml(step.name)}</h4>
                ${itemsHtml || '<p class="text-[11px] text-slate-500">Sin insumos</p>'}
            </div>
        `;
    }).join('');

    const totalSale = targetPortions * Number(r.pricePerPortion || 0);
    document.getElementById('batchCalcSummary').innerHTML = `
        <div class="rounded-xl bg-[#05191f] p-2.5 border border-slate-800">
            <p class="text-[10px] text-slate-400">Costo insumos</p>
            <p class="text-sm font-bold text-[#e8d58f]">${formatUSD(totalCost)}</p>
        </div>
        <div class="rounded-xl bg-[#05191f] p-2.5 border border-slate-800">
            <p class="text-[10px] text-slate-400">Venta estimada</p>
            <p class="text-sm font-bold text-emerald-300">${formatUSD(totalSale)}</p>
        </div>
    `;
    document.getElementById('batchCalcBody').innerHTML = bodyHtml;
};

window.setHistoryFilter = function(filter) {
    state.historyFilter = filter;
    ['all', 'debt', 'payment'].forEach(f => {
        const btn = document.getElementById('filter-' + f);
        if (!btn) return;
        btn.className = f === filter
            ? 'filter-chip px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#80ffff] text-[#05191f] whitespace-nowrap transition'
            : 'filter-chip px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#0b2730] text-slate-300 border border-[#80ffff]/20 whitespace-nowrap transition';
    });
    renderHistory();
};

window.changeHistoryWeek = function(delta) {
    state.historyWeekOffset += delta;
    if (state.historyWeekOffset > 0) state.historyWeekOffset = 0;
    renderHistory();
};

window.renderHistory = function() {
    const query = (document.getElementById('historySearch').value || '').toLowerCase();
    const clientMap = Object.fromEntries(state.clients.map(c => [c.id, c]));
    const { start, end } = getWeekBounds(state.historyWeekOffset);

    document.getElementById('historyWeekLabel').textContent = state.historyWeekOffset === 0 ? 'Semana actual' : (state.historyWeekOffset === -1 ? 'Semana anterior' : `Hace ${Math.abs(state.historyWeekOffset)} semanas`);
    document.getElementById('historyWeekRange').textContent = `Dom ${formatShortDate(start)} – Sáb ${formatShortDate(end)}`;
    const nextBtn = document.getElementById('nextWeekBtn');
    if (nextBtn) { nextBtn.disabled = state.historyWeekOffset >= 0; nextBtn.classList.toggle('opacity-40', state.historyWeekOffset >= 0); }

    let carryBalance = 0, weekBilled = 0, weekPaid = 0, weekCompletedCount = 0;
    const weekTx = [];
    state.transactions.forEach(t => {
        const txDate = parseDateLocal(t.date);
        const amt = Number(t.amount || 0);
        if (txDate < start) carryBalance += getTxAmountForBalance(t);
        else if (txDate >= start && txDate <= end) {
            if (t.type === 'debt' && isDesignCompleted(t)) { weekBilled += amt; weekCompletedCount += 1; }
            if (t.type === 'payment') weekPaid += amt;
            weekTx.push(t);
        }
    });

    document.getElementById('weekCarryAmount').textContent = formatUSD(Math.abs(carryBalance));
    document.getElementById('weekBilled').textContent = formatUSD(weekBilled);
    document.getElementById('weekPaid').textContent = formatUSD(weekPaid);
    document.getElementById('weekFinalAmount').textContent = formatUSD(Math.abs(carryBalance + weekBilled - weekPaid));
    document.getElementById('weekCompletedCount').textContent = `${weekCompletedCount} pedido${weekCompletedCount === 1 ? '' : 's'}`;

    const list = [...weekTx].reverse().filter(t => {
        if (state.historyFilter !== 'all' && t.type !== state.historyFilter) return false;
        const cName = (clientMap[t.clientId]?.name || '').toLowerCase();
        return cName.includes(query) || (t.title || '').toLowerCase().includes(query) || (t.note || '').toLowerCase().includes(query);
    });

    const container = document.getElementById('historyList');
    if (list.length === 0) {
        container.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-6 text-center text-xs text-slate-400">Sin movimientos en esta semana.</div>`;
        return;
    }

    container.innerHTML = list.map(t => {
        const isDebt = t.type === 'debt';
        const completed = isDesignCompleted(t);
        const cObj = clientMap[t.clientId];
        const col = cObj ? getClientColor(cObj.color) : null;
        const badgeClass = col ? `${col.bg} ${col.text}` : 'bg-slate-700 text-slate-300';
        const qtyBadge = isDebt && t.qty > 1 ? ` <span class="tx-qty-badge">x${t.qty}</span>` : '';
        return `
            <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0b2730] border border-slate-700/60">
                <div class="min-w-0 pr-2">
                    <div class="flex items-center gap-1.5">
                        <span class="w-2 h-2 rounded-full ${isDebt ? (completed ? 'bg-[#80ffff]' : 'bg-[#b18afc]') : 'bg-emerald-400'} shrink-0"></span>
                        <p class="tx-desc ${isDebt ? 'tx-desc--title-white' : 'tx-desc--payment'} truncate">${escapeHtml(isDebt ? t.title : 'Abono')}${qtyBadge}</p>
                        ${isDebt ? `<button type="button" onclick="toggleDesignStatus('${t.id}')" class="px-1.5 py-0.5 rounded text-[10px] font-semibold border ${completed ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-[#b18afc]/15 text-[#b18afc] border-[#b18afc]/35'}">${completed ? 'Entregado' : 'En preparación'}</button>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 mt-0.5">
                        <span class="px-1.5 py-0.5 rounded text-[10px] font-medium ${badgeClass} truncate max-w-[125px]">${escapeHtml(cObj ? cObj.name : 'Cliente eliminado')}</span>
                        ${isDebt && t.note ? `<span class="tx-client-highlight truncate">${escapeHtml(t.note)}</span>` : ''}
                    </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <div class="text-right">
                        <span class="text-xs font-bold block ${isDebt ? (completed ? 'text-[#80ffff]' : 'text-[#b18afc]') : 'text-emerald-300'}">${isDebt ? '+' : '-'}${formatUSD(t.amount)}</span>
                        <span class="text-[10px] text-slate-400 block">${t.date}</span>
                    </div>
                    <button type="button" onclick="askDeleteTransaction('${t.id}')" class="p-1 text-slate-500 hover:text-rose-400">✕</button>
                </div>
            </div>
        `;
    }).join('');
};

window.openClientDetail = function(clientId) {
    activeClientDetailId = clientId;
    const client = state.clients.find(c => c.id === clientId);
    if (!client) return;
    const stats = getClientStats(clientId);
    const col = getClientColor(client.color);
    document.getElementById('detailClientColorDot').className = `w-3.5 h-3.5 rounded-full ${col.dot} shrink-0`;
    document.getElementById('detailClientName').textContent = client.name;
    document.getElementById('detailClientPhone').textContent = client.phone || 'Sin teléfono';
    document.getElementById('detailBilled').textContent = formatUSD(stats.billed);
    document.getElementById('detailPaid').textContent = formatUSD(stats.paid);
    document.getElementById('detailPending').textContent = formatUSD(stats.pending);
    document.getElementById('detailEditClientBtn').onclick = () => { closeModal('clientDetailModal'); openClientModal(clientId); };
    document.getElementById('detailDeleteClientBtn').onclick = () => askDeleteClient(clientId);
    document.getElementById('detailAddDebtBtn').onclick = () => { closeModal('clientDetailModal'); openDebtModal(clientId); };
    document.getElementById('detailAddPaymentBtn').onclick = () => { closeModal('clientDetailModal'); openPaymentModal(clientId); };

    const txList = state.transactions.filter(t => t.clientId === clientId).reverse();
    const txContainer = document.getElementById('detailTransactionsList');
    txContainer.innerHTML = txList.length === 0
        ? `<div class="rounded-xl bg-[#05191f] p-4 text-center text-xs text-slate-400">Sin movimientos aún.</div>`
        : txList.map(t => {
            const isDebt = t.type === 'debt';
            const completed = isDesignCompleted(t);
            const qtyLabel = isDebt && t.qty > 1 ? ` <span class="tx-qty-badge">x${t.qty}</span>` : '';
            const noteHtml = isDebt && t.note ? ` · <span class="tx-client-highlight">${escapeHtml(t.note)}</span>` : '';
            return `
                <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#05191f] border border-slate-800">
                    <div class="min-w-0 pr-2">
                        <p class="tx-desc ${isDebt ? 'tx-desc--title-white' : 'tx-desc--payment'} truncate">${escapeHtml(isDebt ? t.title : 'Abono')}${qtyLabel}</p>
                        <p class="text-[10px] text-slate-400">${t.date}${noteHtml}</p>
                    </div>
                    <span class="text-xs font-bold ${isDebt ? (completed ? 'text-[#80ffff]' : 'text-[#b18afc]') : 'text-emerald-300'}">${isDebt ? '+' : '-'}${formatUSD(t.amount)}</span>
                </div>
            `;
        }).join('');
    document.getElementById('clientDetailModal').classList.remove('hidden');
};

function renderColorPicker(selectedColor) {
    document.getElementById('clientColorPicker').innerHTML = CLIENT_COLORS.map(c => `
        <button type="button" onclick="selectClientColor('${c.id}')" class="h-10 rounded-xl flex items-center justify-center border ${c.id === selectedColor ? 'bg-[#05191f] border-white' : 'bg-[#05191f]/60 border-slate-700'}">
            <span class="w-5 h-5 rounded-full ${c.dot}"></span>
        </button>
    `).join('');
}

window.selectClientColor = function(colorId) {
    document.getElementById('clientColorInput').value = colorId;
    renderColorPicker(colorId);
};

window.openClientModal = function(clientId) {
    const client = clientId ? state.clients.find(c => c.id === clientId) : null;
    document.getElementById('clientModalTitle').textContent = client ? 'Editar Cliente' : 'Nuevo Cliente';
    document.getElementById('clientSubmitBtn').textContent = client ? 'Guardar Cambios' : 'Crear Cliente';
    document.getElementById('clientIdInput').value = client ? client.id : '';
    document.getElementById('clientNameInput').value = client ? client.name : '';
    document.getElementById('clientPhoneInput').value = client ? (client.phone || '') : '';
    const color = client ? (client.color || 'violet') : 'violet';
    document.getElementById('clientColorInput').value = color;
    renderColorPicker(color);
    document.getElementById('newClientModal').classList.remove('hidden');
};

window.saveClient = function(e) {
    e.preventDefault();
    const id = document.getElementById('clientIdInput').value;
    const name = document.getElementById('clientNameInput').value.trim();
    const phone = document.getElementById('clientPhoneInput').value.trim();
    const color = document.getElementById('clientColorInput').value || 'violet';
    if (!name) return;
    if (id) {
        const idx = state.clients.findIndex(c => c.id === id);
        if (idx >= 0) state.clients[idx] = { ...state.clients[idx], name, phone, color };
    } else {
        state.clients.push({ id: 'c_' + Date.now(), name, phone, color });
    }
    saveState();
    closeModal('newClientModal');
    renderAll();
    showToast('Cliente guardado');
};

window.askDeleteClient = function(clientId) {
    const client = state.clients.find(c => c.id === clientId);
    if (!client) return;
    pendingDelete = { type: 'client', id: clientId };
    document.getElementById('confirmDeleteTitle').textContent = 'Eliminar cliente';
    document.getElementById('confirmDeleteMessage').textContent = `¿Eliminar a "${client.name}" y sus pedidos?`;
    document.getElementById('confirmDeleteModal').classList.remove('hidden');
};

window.askDeleteTransaction = function(txId) {
    const tx = state.transactions.find(t => t.id === txId);
    if (!tx) return;
    pendingDelete = { type: 'transaction', id: txId };
    document.getElementById('confirmDeleteTitle').textContent = 'Eliminar movimiento';
    document.getElementById('confirmDeleteMessage').textContent = `¿Eliminar "${tx.title}" (${formatUSD(tx.amount)})?`;
    document.getElementById('confirmDeleteModal').classList.remove('hidden');
};

window.toggleDesignStatus = function(txId) {
    const idx = state.transactions.findIndex(t => t.id === txId);
    if (idx < 0) return;
    const current = isDesignCompleted(state.transactions[idx]);
    state.transactions[idx] = { ...state.transactions[idx], status: current ? 'in_progress' : 'completed' };
    saveState();
    renderAll();
    showToast(current ? 'Marcado en preparación' : 'Marcado como entregado');
};

function confirmDeleteAction() {
    if (!pendingDelete) return;
    const { type, id } = pendingDelete;
    pendingDelete = null;
    if (type === 'client') {
        state.clients = state.clients.filter(c => c.id !== id);
        state.transactions = state.transactions.filter(t => t.clientId !== id);
        closeModal('clientDetailModal');
    } else if (type === 'transaction') {
        state.transactions = state.transactions.filter(x => x.id !== id);
    } else if (type === 'ingredient') {
        state.ingredients = state.ingredients.filter(x => x.id !== id);
    } else if (type === 'recipe') {
        state.recipes = state.recipes.filter(x => x.id !== id);
    }
    saveState();
    closeModal('confirmDeleteModal');
    renderAll();
    showToast('Eliminado');
}

window.openDebtModal = function(preselectedClientId) {
    if (!state.clients.length) { openClientModal(); return; }
    if (!state.recipes.length) { openTab('recipes'); showToast('Crea primero una receta'); return; }
    const cSelect = document.getElementById('debtClientSelect');
    cSelect.innerHTML = state.clients.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (preselectedClientId) cSelect.value = preselectedClientId;
    const pSelect = document.getElementById('debtProductSelect');
    pSelect.innerHTML = state.recipes.map(r => `<option value="${r.id}" data-price="${r.pricePerPortion}">${escapeHtml(r.name)} (${formatUSD(r.pricePerPortion)}/porc.)</option>`).join('');
    document.getElementById('debtQty').value = 1;
    document.getElementById('debtStatus').value = 'in_progress';
    document.getElementById('debtNote').value = '';
    updateDebtPrice();
    document.getElementById('debtModal').classList.remove('hidden');
};

window.updateDebtPrice = function() {
    const pSelect = document.getElementById('debtProductSelect');
    const price = Number(pSelect.options[pSelect.selectedIndex]?.dataset.price || 0);
    const qty = Math.max(1, Number(document.getElementById('debtQty').value || 1));
    document.getElementById('debtTotal').value = (price * qty).toFixed(2);
};

window.saveDebt = function(e) {
    e.preventDefault();
    const clientId = document.getElementById('debtClientSelect').value;
    const recipe = state.recipes.find(r => r.id === document.getElementById('debtProductSelect').value);
    const qty = Math.max(1, Number(document.getElementById('debtQty').value || 1));
    const total = Math.max(0, Number(document.getElementById('debtTotal').value || 0));
    const status = document.getElementById('debtStatus').value;
    const note = document.getElementById('debtNote').value.trim();
    state.transactions.push({ id: 't_' + Date.now(), date: new Date().toISOString().split('T')[0], clientId, type: 'debt', status, title: recipe ? recipe.name : 'Pedido', qty, amount: total, note });
    saveState();
    closeModal('debtModal');
    renderAll();
    showToast('Pedido registrado');
};

window.openPaymentModal = function(preselectedClientId) {
    if (!state.clients.length) { openClientModal(); return; }
    const cSelect = document.getElementById('paymentClientSelect');
    cSelect.innerHTML = state.clients.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (preselectedClientId) cSelect.value = preselectedClientId;
    document.getElementById('paymentAmount').value = '';
    document.getElementById('paymentModal').classList.remove('hidden');
};

window.savePayment = function(e) {
    e.preventDefault();
    const clientId = document.getElementById('paymentClientSelect').value;
    const amount = Math.max(0.01, Number(document.getElementById('paymentAmount').value || 0));
    state.transactions.push({ id: 't_' + Date.now(), date: new Date().toISOString().split('T')[0], clientId, type: 'payment', title: 'Abono', qty: 1, amount, note: 'Pago Móvil' });
    saveState();
    closeModal('paymentModal');
    renderAll();
    showToast('Abono registrado');
};

window.exportToCSV = function() {
    const clientMap = Object.fromEntries(state.clients.map(c => [c.id, c.name]));
    let csv = 'Fecha,Cliente,Tipo,Receta,Cantidad,Monto USD,Nota\n';
    state.transactions.forEach(t => {
        csv += [t.date, `"${(clientMap[t.clientId] || '').replace(/"/g, '""')}"`, t.type === 'debt' ? 'Pedido' : 'Abono', `"${(t.title || '').replace(/"/g, '""')}"`, t.qty || 1, Number(t.amount || 0).toFixed(2), `"${(t.note || '').replace(/"/g, '""')}"`].join(',') + '\n';
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pastry_app_registro_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('CSV descargado');
};

window.saveSheetsUrl = function() {
    state.sheetsUrl = document.getElementById('sheetsUrlInput').value.trim();
    saveState();
    showToast('URL guardada');
};

window.syncWithGoogleSheets = async function() {
    const url = document.getElementById('sheetsUrlInput').value.trim();
    if (!url) { showToast('Pega primero la URL de Apps Script'); return; }
    state.sheetsUrl = url;
    saveState();
    const statusEl = document.getElementById('syncStatus');
    statusEl.classList.remove('hidden');
    statusEl.textContent = 'Sincronizando...';
    const clientMap = Object.fromEntries(state.clients.map(c => [c.id, c.name]));
    try {
        await fetch(url, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                app: 'pastry_app',
                namespace: 'reposteria',
                clients: state.clients,
                ingredients: state.ingredients,
                recipes: state.recipes,
                orders: state.orders,
                transactions: state.transactions.map(t => ({
                    date: t.date,
                    clientName: clientMap[t.clientId] || 'Desconocido',
                    type: t.type,
                    title: t.title,
                    qty: t.qty || 1,
                    amount: t.amount,
                    note: t.note || ''
                }))
            })
        });
        statusEl.textContent = 'Sincronización enviada a Google Sheets ✔';
        statusEl.className = 'text-[11px] text-emerald-300 text-center';
    } catch (err) {
        statusEl.textContent = 'Error al conectar.';
        statusEl.className = 'text-[11px] text-rose-400 text-center';
    }
};

window.openAuthModal = function() {
    if (window.PastryFirebase && window.PastryFirebase.getUser && window.PastryFirebase.getUser()) {
        openTab('ingredients');
        return;
    }
    const modal = document.getElementById('loginModal');
    if (modal) modal.classList.remove('hidden');
};

window.handleGoogleLogin = function() {
    if (window.PastryFirebase && typeof window.PastryFirebase.loginWithGoogle === 'function') {
        window.PastryFirebase.loginWithGoogle();
    }
};

window.handleEmailLogin = function(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmailInput').value.trim();
    const pass = document.getElementById('loginPasswordInput').value;
    if (window.PastryFirebase && typeof window.PastryFirebase.loginWithEmail === 'function') {
        window.PastryFirebase.loginWithEmail(email, pass);
    }
};

document.addEventListener('DOMContentLoaded', function() {
    const confirmBtn = document.getElementById('confirmDeleteActionBtn');
    if (confirmBtn) confirmBtn.addEventListener('click', confirmDeleteAction);
    loadState();
    renderAll();
    const initFirebase = () => {
        if (window.PastryFirebase && typeof window.PastryFirebase.startRealtime === 'function') {
            window.PastryFirebase.startRealtime((remoteData) => {
                if (typeof window.applyRemotePastryState === 'function') {
                    window.applyRemotePastryState(remoteData);
                }
            });
        } else {
            setTimeout(initFirebase, 150);
        }
    };
    initFirebase();
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('./sw.js').catch(function() {});
    });
}
