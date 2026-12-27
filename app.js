const STORAGE_KEY = 'pastry_app_registro_v1';

const CLIENT_COLORS = [
    { id: 'violet', label: 'Lila', dot: 'bg-[#b18afc]', ring: 'ring-[#b18afc]/35', border: 'border-l-[#b18afc]', bg: 'bg-[#b18afc]/15', text: 'text-[#b18afc]' },
    { id: 'aqua', label: 'Aqua', dot: 'bg-[#80ffff]', ring: 'ring-[#80ffff]/35', border: 'border-l-[#80ffff]', bg: 'bg-[#80ffff]/15', text: 'text-[#80ffff]' },
    { id: 'emerald', label: 'Esmeralda', dot: 'bg-emerald-400', ring: 'ring-emerald-500/30', border: 'border-l-emerald-400', bg: 'bg-emerald-500/15', text: 'text-emerald-400' },
    { id: 'amber', label: 'Ámbar', dot: 'bg-amber-400', ring: 'ring-amber-500/30', border: 'border-l-amber-400', bg: 'bg-amber-500/15', text: 'text-amber-400' },
    { id: 'rose', label: 'Rosa', dot: 'bg-rose-400', ring: 'ring-rose-500/30', border: 'border-l-rose-400', bg: 'bg-rose-500/15', text: 'text-rose-400' },
    { id: 'sky', label: 'Celeste', dot: 'bg-sky-400', ring: 'ring-sky-500/30', border: 'border-l-sky-400', bg: 'bg-sky-500/15', text: 'text-sky-400' }
];

const DEFAULT_PRODUCTS = [
    { id: 'p1', name: 'Pan de Jamón (45 cm)', category: 'Bolsas / Salados', price: 14 },
    { id: 'p2', name: 'Pan de Jamón (30 cm)', category: 'Bolsas / Salados', price: 10 },
    { id: 'p3', name: 'Torta Tres Leches', category: 'Tortas', price: 22 },
    { id: 'p4', name: 'Quesillo Casero', category: 'Postres', price: 12 },
    { id: 'p5', name: 'Suspiros (Docena)', category: 'Dulces', price: 5 }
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
        title: 'Pan de Jamón (45 cm)',
        qty: 1,
        amount: 14,
        note: 'Pedido inicial de ejemplo'
    }
];

let memoryStore = null;
let state = {
    clients: [],
    products: [],
    transactions: [],
    sheetsUrl: '',
    historyFilter: 'all',
    historyWeekOffset: 0
};
let activeClientDetailId = null;
let pendingDelete = null;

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

function loadState() {
    try {
        const raw = safeStorageGet();
        if (raw) {
            const parsed = JSON.parse(raw);
            state.clients = Array.isArray(parsed.clients) ? parsed.clients : DEFAULT_CLIENTS.map(x => ({ ...x }));
            state.products = Array.isArray(parsed.products) ? parsed.products : DEFAULT_PRODUCTS.map(x => ({ ...x }));
            state.transactions = Array.isArray(parsed.transactions) ? parsed.transactions : DEFAULT_TRANSACTIONS.map(x => ({ ...x }));
            state.sheetsUrl = parsed.sheetsUrl || '';
        } else {
            state.clients = DEFAULT_CLIENTS.map(x => ({ ...x }));
            state.products = DEFAULT_PRODUCTS.map(x => ({ ...x }));
            state.transactions = DEFAULT_TRANSACTIONS.map(x => ({ ...x }));
            saveState();
        }
    } catch (e) {
        state.clients = DEFAULT_CLIENTS.map(x => ({ ...x }));
        state.products = DEFAULT_PRODUCTS.map(x => ({ ...x }));
        state.transactions = DEFAULT_TRANSACTIONS.map(x => ({ ...x }));
    }
    const urlInput = document.getElementById('sheetsUrlInput');
    if (urlInput) urlInput.value = state.sheetsUrl;
}

function getStateSnapshot() {
    return { clients: state.clients, products: state.products, transactions: state.transactions, sheetsUrl: state.sheetsUrl };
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
    const hasClients = Array.isArray(remoteData.clients);
    const hasProducts = Array.isArray(remoteData.products);
    const hasTransactions = Array.isArray(remoteData.transactions);
    if (!hasClients && !hasProducts && !hasTransactions) return;

    const currentRaw = safeStorageGet();
    const nextSnapshot = {
        clients: hasClients ? remoteData.clients : state.clients,
        products: hasProducts ? remoteData.products : state.products,
        transactions: hasTransactions ? remoteData.transactions : state.transactions,
        sheetsUrl: remoteData.sheetsUrl !== undefined ? remoteData.sheetsUrl : state.sheetsUrl
    };
    const nextRaw = JSON.stringify(nextSnapshot);
    if (nextRaw === currentRaw) return;

    state.clients = nextSnapshot.clients;
    state.products = nextSnapshot.products;
    state.transactions = nextSnapshot.transactions;
    state.sheetsUrl = nextSnapshot.sheetsUrl;

    const urlInput = document.getElementById('sheetsUrlInput');
    if (urlInput) urlInput.value = state.sheetsUrl;

    saveState({ skipCloud: true });
    renderAll();
};

function formatUSD(num) {
    return '$' + Number(num || 0).toFixed(2);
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

function isDesignCompleted(tx) {
    return (tx.status || 'completed') === 'completed';
}

function getTxAmountForBalance(tx) {
    const amt = Number(tx.amount || 0);
    if (tx.type === 'payment') return -amt;
    if (tx.type === 'debt') return isDesignCompleted(tx) ? amt : 0;
    return 0;
}

function getClientStats(clientId) {
    let billed = 0, paid = 0, inProgress = 0;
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
    return { billed, paid, inProgress, pending: billed - paid };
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
    renderProducts();
    renderHistory();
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
    document.getElementById('kpiBilled').textContent = formatUSD(totalBilled);
    document.getElementById('kpiPaid').textContent = formatUSD(totalPaid);
    document.getElementById('kpiPending').textContent = formatUSD(totalBilled - totalPaid);

    const pendingClients = state.clients
        .map(c => ({ ...c, ...getClientStats(c.id) }))
        .filter(c => c.pending > 0.009)
        .sort((a, b) => b.pending - a.pending);

    const inProgressDesigns = state.transactions
        .filter(t => t.type === 'debt' && !isDesignCompleted(t));

    const inProgressCountEl = document.getElementById('homeInProgressCount');
    if (inProgressCountEl) inProgressCountEl.textContent = `${inProgressDesigns.length} tarea${inProgressDesigns.length === 1 ? '' : 's'}`;

    const uncollectedBadge = document.getElementById('uncollectedBadge');
    if (uncollectedBadge) uncollectedBadge.textContent = `${pendingClients.length} por cobrar`;

    const inProgressContainer = document.getElementById('homeInProgressList');
    if (inProgressContainer) {
        if (inProgressDesigns.length === 0) {
            inProgressContainer.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-4 text-center text-xs text-slate-400">No hay pedidos en preparación.</div>`;
        } else {
            const clientMap = Object.fromEntries(state.clients.map(c => [c.id, c]));
            inProgressContainer.innerHTML = inProgressDesigns.map((t, i) => {
                const cObj = clientMap[t.clientId];
                const col = cObj ? getClientColor(cObj.color) : CLIENT_COLORS[0];
                return `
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
                `;
            }).join('');
        }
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
                        <p class="text-[11px] text-slate-400">Abonado: ${formatUSD(c.paid)} / Total: ${formatUSD(c.billed)}</p>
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
        const isOwing = c.pending > 0.009;
        const badgeColor = isOwing ? 'text-[#b18afc] bg-[#b18afc]/15 border-[#b18afc]/35' : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20';
        return `
            <div onclick="openClientDetail('${c.id}')" class="flex items-center justify-between p-3.5 rounded-2xl bg-[#0b2730] border border-slate-700/60 border-l-4 ${col.border} cursor-pointer">
                <div class="min-w-0 pr-2">
                    <p class="text-sm font-semibold text-white truncate">${escapeHtml(c.name)}</p>
                    <p class="text-[11px] text-slate-400 truncate">${escapeHtml(c.phone || 'Sin teléfono')}</p>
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

function renderProducts() {
    const container = document.getElementById('productsList');
    if (state.products.length === 0) {
        container.innerHTML = `<div class="rounded-2xl bg-[#0b2730]/60 border border-slate-800 p-6 text-center text-xs text-slate-400">Agrega tortas, quesillos o dulces aquí.</div>`;
        return;
    }
    container.innerHTML = state.products.map(p => `
        <div class="flex items-center justify-between p-3.5 rounded-2xl bg-[#0b2730] border border-slate-700/60">
            <div class="min-w-0 pr-2">
                <p class="text-sm font-semibold text-white truncate">${escapeHtml(p.name)}</p>
                <p class="text-[11px] text-slate-400">${escapeHtml(p.category || 'Panadería')}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <span class="text-sm font-bold text-[#80ffff] mr-1">${formatUSD(p.price)}</span>
                <button type="button" onclick="openProductModal('${p.id}')" class="p-2 rounded-lg bg-[#05191f] text-[#80ffff]">✎</button>
                <button type="button" onclick="deleteProduct('${p.id}')" class="p-2 rounded-lg bg-rose-500/10 text-rose-400">🗑</button>
            </div>
        </div>
    `).join('');
}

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
    } else {
        state.transactions = state.transactions.filter(x => x.id !== id);
    }
    saveState();
    closeModal('confirmDeleteModal');
    renderAll();
    showToast('Eliminado');
}

window.openDebtModal = function(preselectedClientId) {
    if (!state.clients.length) { openClientModal(); return; }
    if (!state.products.length) { openTab('products'); return; }
    const cSelect = document.getElementById('debtClientSelect');
    cSelect.innerHTML = state.clients.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (preselectedClientId) cSelect.value = preselectedClientId;
    const pSelect = document.getElementById('debtProductSelect');
    pSelect.innerHTML = state.products.map(p => `<option value="${p.id}" data-price="${p.price}">${escapeHtml(p.name)} (${formatUSD(p.price)})</option>`).join('');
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
    const product = state.products.find(p => p.id === document.getElementById('debtProductSelect').value);
    const qty = Math.max(1, Number(document.getElementById('debtQty').value || 1));
    const total = Math.max(0, Number(document.getElementById('debtTotal').value || 0));
    const status = document.getElementById('debtStatus').value;
    const note = document.getElementById('debtNote').value.trim();
    state.transactions.push({ id: 't_' + Date.now(), date: new Date().toISOString().split('T')[0], clientId, type: 'debt', status, title: product ? product.name : 'Pedido', qty, amount: total, note });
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

window.openProductModal = function(id) {
    const p = id ? state.products.find(x => x.id === id) : null;
    document.getElementById('productModalTitle').textContent = p ? 'Editar Producto' : 'Nuevo Producto';
    document.getElementById('productIdInput').value = p ? p.id : '';
    document.getElementById('productNameInput').value = p ? p.name : '';
    document.getElementById('productCategoryInput').value = p ? p.category : '';
    document.getElementById('productPriceInput').value = p ? p.price : '';
    document.getElementById('productModal').classList.remove('hidden');
};

window.saveProduct = function(e) {
    e.preventDefault();
    const id = document.getElementById('productIdInput').value;
    const name = document.getElementById('productNameInput').value.trim();
    const category = document.getElementById('productCategoryInput').value.trim() || 'Panadería';
    const price = Math.max(0, Number(document.getElementById('productPriceInput').value || 0));
    if (!name) return;
    if (id) {
        const idx = state.products.findIndex(x => x.id === id);
        if (idx >= 0) state.products[idx] = { id, name, category, price };
    } else {
        state.products.push({ id: 'p_' + Date.now(), name, category, price });
    }
    saveState();
    closeModal('productModal');
    renderProducts();
    showToast('Producto guardado');
};

window.deleteProduct = function(id) {
    state.products = state.products.filter(x => x.id !== id);
    saveState();
    renderProducts();
    showToast('Producto eliminado');
};

window.exportToCSV = function() {
    const clientMap = Object.fromEntries(state.clients.map(c => [c.id, c.name]));
    let csv = 'Fecha,Cliente,Tipo,Producto,Cantidad,Monto USD,Nota\n';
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
                products: state.products,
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

window.getPastryStateSnapshot = function() {
    return {
        namespace: 'reposteria',
        storageKey: STORAGE_KEY,
        ...getStateSnapshot()
    };
};

window.openAuthModal = function() {
    if (window.PastryFirebase && window.PastryFirebase.getUser && window.PastryFirebase.getUser()) {
        openTab('products');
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
