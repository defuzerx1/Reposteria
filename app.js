// Pastry App - Estado, Firebase (Auth + Firestore), inventario, órdenes de compra y pedidos

const STORAGE_KEY = 'pastry_app_state_v1';
const FIREBASE_CONFIG_KEY = 'pastry_app_firebase_config_v1';

const ORDER_STATUS_LABELS = {
  por_realizar: 'Por realizar',
  realizado: 'Realizado',
  entregado: 'Entregado'
};

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const defaultState = () => ({
  clients: [],
  transactions: [],
  ingredients: [
    { id: 'ing_harina', name: 'Harina de trigo', packageAmount: 1000, unit: 'g', stock: 2500, minStock: 1000, packagePrice: 1.5 },
    { id: 'ing_azucar', name: 'Azúcar', packageAmount: 1000, unit: 'g', stock: 1200, minStock: 500, packagePrice: 1.4 },
    { id: 'ing_leche', name: 'Leche líquida', packageAmount: 1000, unit: 'ml', stock: 1000, minStock: 1000, packagePrice: 1.8 }
  ],
  recipes: [
    {
      id: 'rec_tres_leches',
      name: 'Torta Tres Leches',
      portionsPerBatch: 12,
      pricePerPortion: 2.5,
      steps: [
        { id: 'step_1', title: 'Bizcocho', items: [{ ingredientId: 'ing_harina', amount: 300 }, { ingredientId: 'ing_azucar', amount: 250 }] },
        { id: 'step_2', title: 'Remojo', items: [{ ingredientId: 'ing_leche', amount: 500 }] }
      ]
    }
  ],
  orders: [],
  shoppingList: [],
  historyWeekOffset: 0,
  historyFilter: 'all',
  calendarYear: new Date().getFullYear(),
  calendarMonth: new Date().getMonth(),
  selectedCalendarDate: null,
  updatedAt: new Date().toISOString()
});

let state = loadState();
let draftOrderSplits = [];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    const merged = { ...base, ...parsed };
    delete merged.sheetsUrl;
    merged.ingredients = (merged.ingredients || []).map((ing) => ({
      ...ing,
      stock: Number(ing.stock ?? ing.packageAmount ?? 0),
      minStock: Number(ing.minStock ?? 0),
      packageAmount: Number(ing.packageAmount ?? 1),
      packagePrice: Number(ing.packagePrice ?? 0)
    }));
    merged.orders = (merged.orders || []).map((ord) => ({
      ...ord,
      status: normalizeOrderStatus(ord.status)
    }));
    return merged;
  } catch (err) {
    console.error('Error cargando estado:', err);
    return defaultState();
  }
}

function saveState(options = {}) {
  state.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Error guardando estado:', err);
  }
  if (!options.skipCloud && typeof window.pastryFirebaseSync?.pushState === 'function') {
    window.pastryFirebaseSync.pushState(state);
  }
}

// --- Configuración Firebase ---
function getFirebaseConfig() {
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_KEY);
    if (!raw) return null;
    const cfg = JSON.parse(raw);
    if (cfg && cfg.apiKey && cfg.projectId) return cfg;
    return null;
  } catch {
    return null;
  }
}

function openFirebaseConfigModal() {
  const existing = getFirebaseConfig();
  const textarea = document.getElementById('firebaseConfigJsonInput');
  if (textarea) {
    textarea.value = existing ? JSON.stringify(existing, null, 2) : '';
  }
  openModal('firebaseConfigModal');
}

function saveFirebaseConfigFromModal(event) {
  event.preventDefault();
  const raw = (document.getElementById('firebaseConfigJsonInput')?.value || '').trim();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed.apiKey || !parsed.projectId) {
      showToast('Faltan apiKey o projectId en la configuración');
      return;
    }
    localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(parsed));
    closeModal('firebaseConfigModal');
    window.pastryFirebaseSync?.init(parsed);
    showToast('Configuración de Firebase guardada');
  } catch {
    showToast('JSON de Firebase inválido');
  }
}

function clearFirebaseConfig() {
  localStorage.removeItem(FIREBASE_CONFIG_KEY);
  closeModal('firebaseConfigModal');
  window.pastryFirebaseSync?.disconnect();
  showToast('Configuración de Firebase eliminada');
}

function openAuthModal() {
  if (!getFirebaseConfig()) {
    openFirebaseConfigModal();
    showToast('Primero configura Firebase');
    return;
  }
  if (window.pastryFirebaseSync?.currentUser) {
    window.pastryFirebaseSync.signOut();
    return;
  }
  openModal('loginModal');
}

function handleGoogleLogin() {
  window.pastryFirebaseSync?.signInWithGoogle();
}

function handleEmailLogin(event) {
  event.preventDefault();
  const email = document.getElementById('loginEmailInput')?.value || '';
  const password = document.getElementById('loginPasswordInput')?.value || '';
  window.pastryFirebaseSync?.signInWithEmail(email, password);
}

function forceFirebaseSync() {
  if (!window.pastryFirebaseSync?.pushState) {
    showToast('Configura e inicia sesión en Firebase primero');
    return;
  }
  window.pastryFirebaseSync.pushState(state, true);
}

function normalizeOrderStatus(status) {
  if (status === 'entregado' || status === 'completed') return 'entregado';
  if (status === 'realizado' || status === 'listo_retirar') return 'realizado';
  return 'por_realizar';
}

function formatUSD(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function showToast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function openModal(id) {
  document.getElementById(id)?.classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id)?.classList.add('hidden');
}

function openTab(tabName) {
  document.querySelectorAll('.tab-view').forEach((sec) => sec.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`)?.classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.remove('text-[#80ffff]');
    btn.classList.add('text-slate-400');
  });
  const activeNav = document.getElementById(`nav-${tabName}`);
  activeNav?.classList.remove('text-slate-400');
  activeNav?.classList.add('text-[#80ffff]');
  renderAll();
}

function getIngredientById(id) {
  return state.ingredients.find((i) => i.id === id) || null;
}

function getRecipeIngredientTotals(recipe, targetPortions) {
  const basePortions = Math.max(1, Number(recipe?.portionsPerBatch || 1));
  const scale = Math.max(1, Number(targetPortions || basePortions)) / basePortions;
  const totals = new Map();
  (recipe?.steps || []).forEach((step) => {
    (step.items || []).forEach((item) => {
      const ing = getIngredientById(item.ingredientId);
      if (!ing) return;
      const needed = Number(item.amount || 0) * scale;
      const prev = totals.get(ing.id) || { ingredient: ing, needed: 0 };
      prev.needed += needed;
      totals.set(ing.id, prev);
    });
  });
  return Array.from(totals.values());
}

function getRecipeBatchCost(recipe) {
  const totals = getRecipeIngredientTotals(recipe, recipe?.portionsPerBatch || 1);
  return totals.reduce((sum, { ingredient, needed }) => {
    const pkg = Math.max(0.0001, Number(ingredient.packageAmount || 1));
    return sum + (needed / pkg) * Number(ingredient.packagePrice || 0);
  }, 0);
}

function computeOrderStockAnalysis(recipe, portions) {
  const reqs = recipe ? getRecipeIngredientTotals(recipe, portions) : [];
  const rows = [];
  const purchaseOrders = [];
  reqs.forEach(({ ingredient, needed }) => {
    const available = Number(ingredient.stock || 0);
    const deficit = Math.max(0, needed - available);
    const pkgAmt = Math.max(0.0001, Number(ingredient.packageAmount || 1));
    const packagesToBuy = deficit > 0 ? Math.ceil(deficit / pkgAmt) : 0;
    const buyQty = packagesToBuy * pkgAmt;
    const buyCost = packagesToBuy * Number(ingredient.packagePrice || 0);
    rows.push({ ingredient, needed, available, deficit, packagesToBuy, buyQty, buyCost });
    if (packagesToBuy > 0) {
      purchaseOrders.push({
        ingredientId: ingredient.id, name: ingredient.name, unit: ingredient.unit,
        needed, available, deficit, packageAmount: pkgAmt, packagesToBuy, buyQty, buyCost
      });
    }
  });
  return { rows, purchaseOrders };
}

function evaluateOrderStockRequirements() {
  const recipeId = document.getElementById('orderRecipeSelect')?.value;
  const portions = Math.max(1, Number(document.getElementById('orderTotalPortionsInput')?.value || 1));
  const recipe = state.recipes.find((r) => r.id === recipeId);
  const badge = document.getElementById('orderStockBadge');
  const breakdown = document.getElementById('orderStockBreakdown');
  const poBox = document.getElementById('orderPurchaseOrderBox');
  const poList = document.getElementById('orderPurchaseOrderList');
  if (!recipe || !breakdown) return;
  const { rows, purchaseOrders } = computeOrderStockAnalysis(recipe, portions);
  breakdown.innerHTML = rows.length
    ? rows.map((r) => `<div class="flex items-center justify-between gap-2"><span class="truncate">${r.ingredient.name}</span><span class="${r.deficit <= 0 ? 'text-emerald-300' : 'text-rose-300'} font-semibold shrink-0">Req: ${r.needed.toFixed(0)} ${r.ingredient.unit} · Stock: ${r.available.toFixed(0)}</span></div>`).join('')
    : '<p class="text-slate-400">Esta receta no tiene insumos vinculados.</p>';
  if (purchaseOrders.length > 0) {
    badge.textContent = `Faltan ${purchaseOrders.length}`;
    badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold';
    poBox?.classList.remove('hidden');
    if (poList) {
      poList.innerHTML = purchaseOrders.map((po) => `<div class="flex items-center justify-between gap-2 rounded-lg bg-[#05191f] px-2.5 py-1.5 border border-slate-800"><div><p class="font-semibold text-white">${po.name}</p><p class="text-[10px] text-slate-400">Faltan ${po.deficit.toFixed(0)} ${po.unit} → Comprar ${po.packagesToBuy} pres.</p></div><span class="text-[#80ffff] font-bold">${formatUSD(po.buyCost)}</span></div>`).join('');
    }
  } else {
    badge.textContent = 'Stock OK';
    badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold';
    poBox?.classList.add('hidden');
  }
}

function openShoppingListModal() {
  const container = document.getElementById('shoppingListItems');
  const totalEl = document.getElementById('shoppingListTotalCost');
  if (!container) return;
  if (!state.shoppingList.length) {
    container.innerHTML = '<p class="text-slate-400 text-center py-4">No hay insumos pendientes por comprar.</p>';
    if (totalEl) totalEl.textContent = '$0.00';
    openModal('shoppingListModal');
    return;
  }
  let total = 0;
  container.innerHTML = state.shoppingList.map((item) => {
    total += Number(item.buyCost || 0);
    return `<div class="rounded-xl bg-[#05191f] border border-slate-800 p-3 flex items-center justify-between gap-2"><div><p class="font-bold text-white">${item.name}</p><p class="text-[11px] text-slate-400">Comprar ${item.packagesToBuy} pres. · +${Number(item.buyQty).toFixed(0)} ${item.unit}</p></div><span class="text-xs font-bold text-[#80ffff]">${formatUSD(item.buyCost)}</span></div>`;
  }).join('');
  if (totalEl) totalEl.textContent = formatUSD(total);
  openModal('shoppingListModal');
}

function clearShoppingList() {
  state.shoppingList = [];
  saveState();
  openShoppingListModal();
  renderIngredients();
}

function applyShoppingListToStock() {
  state.shoppingList.forEach((item) => {
    const ing = getIngredientById(item.ingredientId);
    if (ing) ing.stock = Number(ing.stock || 0) + Number(item.buyQty || 0);
  });
  state.shoppingList = [];
  saveState();
  closeModal('shoppingListModal');
  renderAll();
  showToast('Stock actualizado');
}

function openOrderModal(defaultDate = null) {
  draftOrderSplits = [];
  const recipeSelect = document.getElementById('orderRecipeSelect');
  const clientSelect = document.getElementById('orderClientSelect');
  if (recipeSelect) {
    recipeSelect.innerHTML = '<option value="">-- Sin receta base --</option>' +
      state.recipes.map((r) => `<option value="${r.id}">${r.name} (${r.portionsPerBatch} porc.)</option>`).join('');
  }
  if (clientSelect) {
    clientSelect.innerHTML = state.clients.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  }
  document.getElementById('orderTitleInput').value = '';
  document.getElementById('orderTotalPortionsInput').value = 12;
  document.getElementById('orderPricePerPortionInput').value = '2.50';
  document.getElementById('orderDeliveryDateInput').value = defaultDate || state.selectedCalendarDate || todayISO();
  document.getElementById('orderStatusInput').value = 'por_realizar';
  renderOrderSplitsDraft();
  evaluateOrderStockRequirements();
  openModal('orderModal');
}

function onOrderRecipeChange() {
  const recipe = state.recipes.find((r) => r.id === document.getElementById('orderRecipeSelect')?.value);
  if (recipe) {
    document.getElementById('orderTitleInput').value = recipe.name;
    document.getElementById('orderTotalPortionsInput').value = recipe.portionsPerBatch || 12;
    document.getElementById('orderPricePerPortionInput').value = Number(recipe.pricePerPortion || 0).toFixed(2);
    renderOrderSplitsDraft();
  }
  evaluateOrderStockRequirements();
}

function addOrderSplitDraft() {
  const client = state.clients.find((c) => c.id === document.getElementById('orderClientSelect')?.value);
  const portions = Math.max(1, Number(document.getElementById('orderSplitPortionsInput')?.value || 1));
  if (!client) return showToast('Crea un cliente primero');
  draftOrderSplits.push({ clientId: client.id, clientName: client.name, portions, paid: false });
  renderOrderSplitsDraft();
}

function removeOrderSplitDraft(idx) {
  draftOrderSplits.splice(idx, 1);
  renderOrderSplitsDraft();
}

function renderOrderSplitsDraft() {
  const totalPortions = Math.max(1, Number(document.getElementById('orderTotalPortionsInput')?.value || 1));
  const assigned = draftOrderSplits.reduce((s, d) => s + Number(d.portions || 0), 0);
  const label = document.getElementById('orderRemainingPortionsLabel');
  if (label) label.textContent = `Restantes por asignar: ${Math.max(0, totalPortions - assigned)} / ${totalPortions}`;
  const list = document.getElementById('orderSplitsDraftList');
  if (list) {
    list.innerHTML = draftOrderSplits.map((d, idx) => `<div class="flex items-center justify-between text-[11px] bg-[#0b2730] px-2.5 py-1.5 rounded-lg border border-slate-800"><span>${d.clientName} — <strong>${d.portions}</strong> porc.</span><button type="button" onclick="removeOrderSplitDraft(${idx})" class="text-rose-300">✕</button></div>`).join('');
  }
}

function saveOrder(event) {
  event.preventDefault();
  const recipeId = document.getElementById('orderRecipeSelect').value || null;
  const title = document.getElementById('orderTitleInput').value.trim();
  const totalPortions = Math.max(1, Number(document.getElementById('orderTotalPortionsInput').value || 1));
  const pricePerPortion = Math.max(0, Number(document.getElementById('orderPricePerPortionInput').value || 0));
  const deliveryDate = document.getElementById('orderDeliveryDateInput').value || todayISO();
  const status = normalizeOrderStatus(document.getElementById('orderStatusInput').value);
  const recipe = recipeId ? state.recipes.find((r) => r.id === recipeId) : null;

  if (recipe) {
    const { rows, purchaseOrders } = computeOrderStockAnalysis(recipe, totalPortions);
    if (document.getElementById('deductStockOnSaveCheckbox')?.checked) {
      rows.forEach(({ ingredient, needed }) => {
        ingredient.stock = Math.max(0, Number(ingredient.stock || 0) - needed);
      });
    }
    if (document.getElementById('autoCreatePurchaseOrderCheckbox')?.checked && purchaseOrders.length) {
      purchaseOrders.forEach((po) => {
        const existing = state.shoppingList.find((item) => item.ingredientId === po.ingredientId);
        if (existing) {
          existing.packagesToBuy += po.packagesToBuy;
          existing.buyQty += po.buyQty;
          existing.buyCost += po.buyCost;
        } else {
          state.shoppingList.push({ id: uid('po'), orderTitle: title, ...po });
        }
      });
    }
  }

  const order = {
    id: uid('ord'), recipeId, title, totalPortions, pricePerPortion, deliveryDate, status,
    splits: draftOrderSplits.map((s) => ({ ...s })), createdAt: new Date().toISOString()
  };
  state.orders.unshift(order);
  order.splits.forEach((sp) => {
    state.transactions.unshift({
      id: uid('tx'), type: 'debt', clientId: sp.clientId,
      productName: `${title} (${sp.portions} porc.)`, qty: sp.portions,
      amount: sp.portions * pricePerPortion, date: deliveryDate, deliveryDate
    });
  });
  saveState();
  closeModal('orderModal');
  renderAll();
  showToast('Pedido guardado');
}

function cycleOrderStatus(orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return;
  const seq = ['por_realizar', 'realizado', 'entregado'];
  order.status = seq[(seq.indexOf(normalizeOrderStatus(order.status)) + 1) % seq.length];
  saveState();
  renderAll();
}

function toggleOrderSplitPaid(orderId, splitIdx) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order?.splits?.[splitIdx]) return;
  order.splits[splitIdx].paid = !order.splits[splitIdx].paid;
  saveState();
  renderAll();
}

function clearCalendarDateFilter() {
  state.selectedCalendarDate = null;
  saveState();
  renderOrdersTab();
  renderCalendar();
}

function renderHomeCounters() {
  const toDeliver = state.orders.filter((o) => normalizeOrderStatus(o.status) !== 'entregado').length;
  let ordersToCollect = 0;
  let unpaidPortions = 0;
  state.orders.forEach((o) => {
    const unpaid = (o.splits || []).filter((s) => !s.paid);
    if (unpaid.length) {
      ordersToCollect += 1;
      unpaidPortions += unpaid.reduce((s, x) => s + Number(x.portions || 0), 0);
    }
  });
  document.getElementById('homeOrdersToDeliver').textContent = String(toDeliver);
  document.getElementById('homeOrdersToCollect').textContent = String(ordersToCollect);
  document.getElementById('homeUnpaidPortions').textContent = `${unpaidPortions} porciones sin cobrar`;

  const billed = state.transactions.filter((t) => t.type === 'debt').reduce((s, t) => s + Number(t.amount || 0), 0);
  const paid = state.transactions.filter((t) => t.type === 'payment').reduce((s, t) => s + Number(t.amount || 0), 0);
  document.getElementById('kpiBilled').textContent = formatUSD(billed);
  document.getElementById('kpiPaid').textContent = formatUSD(paid);
  document.getElementById('kpiPending').textContent = formatUSD(Math.max(0, billed - paid));

  const pendingOrders = state.orders.filter((o) => normalizeOrderStatus(o.status) === 'por_realizar');
  document.getElementById('homeInProgressCount').textContent = `${pendingOrders.length} tareas`;
  document.getElementById('homeInProgressList').innerHTML = pendingOrders.length
    ? pendingOrders.map((o) => `<div class="rounded-xl bg-[#0b2730] border border-[#80ffff]/20 p-3 flex items-center justify-between gap-2"><div><p class="text-xs font-bold text-white">${o.title}</p><p class="text-[10px] text-slate-400">Entrega: ${o.deliveryDate} · ${o.totalPortions} porc.</p></div><button type="button" onclick="cycleOrderStatus('${o.id}')" class="px-2.5 py-1 rounded-lg bg-[#80ffff]/15 text-[#80ffff] text-[11px] font-bold">Por realizar</button></div>`).join('')
    : '<p class="text-xs text-slate-400">No hay pedidos por realizar.</p>';
}

function renderOrdersTab() {
  const filterStatus = document.getElementById('ordersStatusFilter')?.value || 'all';
  const badge = document.getElementById('ordersDateFilterBadge');
  if (badge) {
    if (state.selectedCalendarDate) {
      badge.textContent = `Fecha: ${state.selectedCalendarDate} ✕`;
      badge.classList.remove('hidden');
    } else badge.classList.add('hidden');
  }
  let list = state.orders.slice();
  if (filterStatus !== 'all') list = list.filter((o) => normalizeOrderStatus(o.status) === filterStatus);
  if (state.selectedCalendarDate) list = list.filter((o) => o.deliveryDate === state.selectedCalendarDate);
  const container = document.getElementById('ordersList');
  if (!container) return;
  container.innerHTML = list.length ? list.map((o) => {
    const st = normalizeOrderStatus(o.status);
    const totalSale = Number(o.totalPortions || 0) * Number(o.pricePerPortion || 0);
    const splitsHtml = (o.splits || []).map((sp, idx) => `<button type="button" onclick="toggleOrderSplitPaid('${o.id}', ${idx})" class="w-full flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-[#05191f] border border-slate-800"><span>${sp.clientName} (${sp.portions} porc.)</span><span class="${sp.paid ? 'text-emerald-300 font-bold' : 'text-rose-300'}">${sp.paid ? 'Cobrado' : 'Por cobrar'}</span></button>`).join('');
    return `<div class="rounded-2xl bg-[#0b2730] border border-[#80ffff]/20 p-3.5 space-y-2.5"><div class="flex items-start justify-between gap-2"><div><h3 class="text-sm font-bold text-white">${o.title}</h3><p class="text-[11px] text-slate-400">Entrega: <strong class="text-[#80ffff]">${o.deliveryDate}</strong> · ${o.totalPortions} porc. · ${formatUSD(totalSale)}</p></div><button type="button" onclick="cycleOrderStatus('${o.id}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#b18afc]/20 text-[#b18afc]">${ORDER_STATUS_LABELS[st]}</button></div>${splitsHtml ? `<div class="space-y-1">${splitsHtml}</div>` : ''}</div>`;
  }).join('') : '<div class="rounded-2xl bg-[#0b2730] border border-slate-800 p-5 text-center text-xs text-slate-400">No hay pedidos con este filtro.</div>';
}

function renderCalendar() {
  const year = state.calendarYear;
  const month = state.calendarMonth;
  const grid = document.getElementById('calendarGrid');
  if (!grid) return;
  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  document.getElementById('calendarMonthLabel').textContent = firstDay.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' });
  const monthOrders = state.orders.filter((o) => String(o.deliveryDate || '').startsWith(monthPrefix));
  const estSales = monthOrders.reduce((s, o) => s + Number(o.totalPortions || 0) * Number(o.pricePerPortion || 0), 0);
  document.getElementById('calendarEstimatedSales').textContent = formatUSD(estSales);

  const cells = Array.from({ length: startWeekday }, () => '<div class="h-12"></div>');
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${monthPrefix}-${String(d).padStart(2, '0')}`;
    const dayOrders = monthOrders.filter((o) => o.deliveryDate === iso);
    const active = state.selectedCalendarDate === iso;
    cells.push(`<button type="button" onclick="selectCalendarDay('${iso}')" class="h-12 rounded-xl border p-1 flex flex-col items-center justify-center ${active ? 'bg-[#80ffff]/20 border-[#80ffff] text-white' : dayOrders.length ? 'bg-[#0b2730] border-[#b18afc]/50 text-white' : 'bg-[#0b2730]/60 border-slate-800 text-slate-400'}"><span class="text-xs font-bold">${d}</span>${dayOrders.length ? `<span class="text-[9px] text-[#80ffff]">${dayOrders.length} ped.</span>` : ''}</button>`);
  }
  grid.innerHTML = cells.join('');
}

function selectCalendarDay(iso) {
  state.selectedCalendarDate = state.selectedCalendarDate === iso ? null : iso;
  saveState({ skipCloud: true });
  renderCalendar();
}

function changeCalendarMonth(delta) {
  const dt = new Date(state.calendarYear, state.calendarMonth + delta, 1);
  state.calendarYear = dt.getFullYear();
  state.calendarMonth = dt.getMonth();
  saveState({ skipCloud: true });
  renderCalendar();
}

function renderIngredients() {
  const q = (document.getElementById('ingredientSearch')?.value || '').toLowerCase().trim();
  const list = document.getElementById('ingredientsList');
  if (!list) return;
  const lowStock = state.ingredients.filter((i) => Number(i.stock || 0) <= Number(i.minStock || 0));
  document.getElementById('lowStockCount').textContent = String(lowStock.length);
  document.getElementById('shoppingListCount').textContent = `${state.shoppingList.length} items`;
  const filtered = state.ingredients.filter((i) => i.name.toLowerCase().includes(q));
  list.innerHTML = filtered.map((ing) => {
    const isLow = Number(ing.stock || 0) <= Number(ing.minStock || 0);
    return `<div class="rounded-2xl bg-[#0b2730] border ${isLow ? 'border-amber-400/45' : 'border-[#80ffff]/20'} p-3 flex items-center justify-between gap-2"><div><p class="text-sm font-bold text-white">${ing.name}</p><p class="text-[11px] text-slate-400">Pres.: ${ing.packageAmount} ${ing.unit} · ${formatUSD(ing.packagePrice)}</p></div><div class="text-right"><p class="text-xs font-extrabold ${isLow ? 'text-amber-300' : 'text-emerald-300'}">Stock: ${Number(ing.stock || 0).toFixed(0)} ${ing.unit}</p><button type="button" onclick="openIngredientModal('${ing.id}')" class="text-[11px] text-[#80ffff] underline">Editar</button></div></div>`;
  }).join('');
}

function openIngredientModal(id = null) {
  const ing = id ? getIngredientById(id) : null;
  document.getElementById('ingredientModalTitle').textContent = ing ? 'Editar Insumo' : 'Nuevo Insumo';
  document.getElementById('ingredientIdInput').value = ing?.id || '';
  document.getElementById('ingredientNameInput').value = ing?.name || '';
  document.getElementById('ingredientAmountInput').value = ing?.packageAmount ?? 1000;
  document.getElementById('ingredientUnitInput').value = ing?.unit || 'g';
  document.getElementById('ingredientStockInput').value = ing?.stock ?? 0;
  document.getElementById('ingredientMinStockInput').value = ing?.minStock ?? 0;
  document.getElementById('ingredientPriceInput').value = ing?.packagePrice ?? 0;
  openModal('ingredientModal');
}

function saveIngredient(event) {
  event.preventDefault();
  const id = document.getElementById('ingredientIdInput').value || uid('ing');
  const payload = {
    id,
    name: document.getElementById('ingredientNameInput').value.trim(),
    packageAmount: Math.max(0.01, Number(document.getElementById('ingredientAmountInput').value || 1)),
    unit: document.getElementById('ingredientUnitInput').value,
    stock: Math.max(0, Number(document.getElementById('ingredientStockInput').value || 0)),
    minStock: Math.max(0, Number(document.getElementById('ingredientMinStockInput').value || 0)),
    packagePrice: Math.max(0, Number(document.getElementById('ingredientPriceInput').value || 0))
  };
  const idx = state.ingredients.findIndex((i) => i.id === id);
  if (idx >= 0) state.ingredients[idx] = payload;
  else state.ingredients.push(payload);
  saveState();
  closeModal('ingredientModal');
  renderAll();
  showToast('Insumo guardado');
}

function renderRecipes() {
  const container = document.getElementById('recipesList');
  if (!container) return;
  container.innerHTML = state.recipes.map((rec) => {
    const batchCost = getRecipeBatchCost(rec);
    const unitCost = batchCost / Math.max(1, Number(rec.portionsPerBatch || 1));
    return `<div class="rounded-2xl bg-[#0b2730] border border-[#e8d58f]/25 p-4 flex items-start justify-between gap-2"><div><h3 class="text-sm font-bold text-white">${rec.name}</h3><p class="text-[11px] text-slate-400">${rec.portionsPerBatch} porc./tanda · Venta: ${formatUSD(rec.pricePerPortion)}/porc.</p></div><div class="text-right"><p class="text-xs font-bold text-[#e8d58f]">Costo tanda: ${formatUSD(batchCost)}</p><p class="text-[11px] text-[#80ffff]">Unitario: ${formatUSD(unitCost)}</p></div></div>`;
  }).join('');
}

function renderClients() {
  const q = (document.getElementById('clientSearch')?.value || '').toLowerCase().trim();
  const list = document.getElementById('clientsList');
  if (!list) return;
  const filtered = state.clients.filter((c) => c.name.toLowerCase().includes(q) || (c.phone || '').includes(q));
  list.innerHTML = filtered.length
    ? filtered.map((c) => `<div class="rounded-2xl bg-[#0b2730] border border-[#b18afc]/25 p-3 flex items-center justify-between"><div><p class="text-sm font-bold text-white">${c.name}</p><p class="text-xs text-slate-400">${c.phone || 'Sin teléfono'}</p></div></div>`).join('')
    : '<p class="text-xs text-slate-400">No hay clientes registrados.</p>';
}

function openClientModal() {
  document.getElementById('clientIdInput').value = '';
  document.getElementById('clientNameInput').value = '';
  document.getElementById('clientPhoneInput').value = '';
  openModal('newClientModal');
}

function saveClient(event) {
  event.preventDefault();
  const name = document.getElementById('clientNameInput').value.trim();
  const phone = document.getElementById('clientPhoneInput').value.trim();
  state.clients.push({ id: uid('cli'), name, phone, color: 'violet' });
  saveState();
  closeModal('newClientModal');
  renderClients();
  showToast('Cliente creado');
}

function openPaymentModal() {
  const sel = document.getElementById('paymentClientSelect');
  if (sel) sel.innerHTML = state.clients.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
  document.getElementById('paymentAmount').value = '';
  openModal('paymentModal');
}

function savePayment(event) {
  event.preventDefault();
  const clientId = document.getElementById('paymentClientSelect').value;
  const amount = Number(document.getElementById('paymentAmount').value || 0);
  if (!clientId || amount <= 0) return;
  state.transactions.unshift({ id: uid('pay'), type: 'payment', clientId, amount, date: todayISO(), productName: 'Abono' });
  saveState();
  closeModal('paymentModal');
  renderHomeCounters();
  showToast('Abono registrado');
}

function exportToCSV() {
  const rows = [['Tipo', 'Producto', 'Monto', 'Fecha']];
  state.transactions.forEach((t) => rows.push([t.type, t.productName || '', t.amount || 0, t.date || '']));
  const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pastry-app-${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function renderAll() {
  renderHomeCounters();
  renderOrdersTab();
  renderCalendar();
  renderIngredients();
  renderRecipes();
  renderClients();
}

document.addEventListener('DOMContentLoaded', () => {
  renderAll();
});
