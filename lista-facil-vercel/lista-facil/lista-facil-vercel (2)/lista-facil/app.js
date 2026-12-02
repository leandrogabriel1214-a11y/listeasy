/* ===================== CONSTANTES ===================== */
const STORAGE_KEY_V1 = "lista-facil-v1";
const STORAGE_KEY_V2 = "lista-facil-v2";
const THEME_KEY = "lista-facil-theme";

const CATEGORIES = ["Mercearia", "Hortifruti", "Limpeza", "Higiene", "Bebidas", "Outros"];
const QTY_STEP = { un: 1, pacote: 1, caixa: 1, kg: 0.1, L: 0.1, g: 50, ml: 50 };

const PANTRY_STATUS_ORDER = ["tem", "acabando", "falta"];
const PANTRY_STATUS_LABEL = { tem: "Tem", acabando: "Está acabando", falta: "Não tem" };
const PANTRY_STATUS_ICON = { tem: "✓", acabando: "!", falta: "✕" };

const SHOP_STATUS_ORDER = ["pendente", "comprado", "semelhante", "nao_tinha"];
const SHOP_STATUS_LABEL = { pendente: "Pendente", comprado: "Comprado", semelhante: "Comprei um semelhante", nao_tinha: "Não tinha" };
const SHOP_STATUS_ICON = { pendente: "", comprado: "✓", semelhante: "≈", nao_tinha: "✕" };

/* ===================== HELPERS DE DOM ===================== */
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
function uid() { return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); }
function esc(s) { return String(s == null ? "" : s); } // usado apenas para texto (textContent já escapa sozinho)

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2400);
}

function dateText() {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "short" }).format(new Date()).replace(".", "");
}
function dateTextLong() {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).format(new Date());
}

function formatQty(n) {
  const num = Number(n) || 0;
  return num.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}
function formatBRL(n) {
  return (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/* ===================== ESTADO E PERSISTÊNCIA ===================== */
function defaultState() {
  return { pantry: [], shoppingLists: [] };
}

function migrateFromV1() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V1);
    if (!raw) return null;
    const oldLists = JSON.parse(raw);
    if (!Array.isArray(oldLists)) return null;
    const shoppingLists = oldLists.map((list) => ({
      id: list.id || uid(),
      name: list.name || "Lista",
      createdAt: list.createdAt || Date.now(),
      items: (list.items || []).map((it) => ({
        id: it.id || uid(),
        name: it.name || "Item",
        category: it.category || "Outros",
        unit: "un",
        qty: Number(it.qty) || 1,
        price: null,
        status: it.done ? "comprado" : "pendente",
        substitute: "",
        pantryRefId: null,
      })),
    }));
    return { pantry: [], shoppingLists };
  } catch {
    return null;
  }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V2);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.pantry) && Array.isArray(parsed.shoppingLists)) return parsed;
    }
  } catch { /* ignora e tenta migrar */ }

  const migrated = migrateFromV1();
  if (migrated) {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(migrated));
    return migrated;
  }
  return defaultState();
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(state.data));
  } catch {
    toast("Não foi possível salvar. Verifique o espaço de armazenamento do navegador.");
  }
  updateSidebarCounts();
}

const state = {
  data: load(),
  view: "pantry", // 'pantry' | 'shoppingGrid' | 'shoppingDetail'
  activeListId: null,
  pantryCatFilter: "all",
  pantryStatusFilter: "all",
  detailCatFilter: "all",
};

function activeList() { return state.data.shoppingLists.find((l) => l.id === state.activeListId); }

/* ===================== TEMA ===================== */
function initTheme() {
  let theme = localStorage.getItem(THEME_KEY);
  if (!theme) theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  applyTheme(theme);
}
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  $("#themeIcon").textContent = theme === "dark" ? "☀" : "🌙";
  $("#themeLabel").textContent = theme === "dark" ? "Modo claro" : "Modo escuro";
}
function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  applyTheme(current === "dark" ? "light" : "dark");
}

/* ===================== NAVEGAÇÃO ENTRE VIEWS ===================== */
function setView(view) {
  state.view = view;
  $("#pantryView").hidden = view !== "pantry";
  $("#listsView").hidden = view !== "shoppingGrid";
  $("#detailView").hidden = view !== "shoppingDetail";
  $("#pantryTopActions").hidden = view !== "pantry";
  $("#shoppingTopActions").hidden = view === "pantry";
  $("#navPantry").classList.toggle("active", view === "pantry");
  $("#navShopping").classList.toggle("active", view !== "pantry");

  if (view === "pantry") {
    $("#viewEyebrow").textContent = "MINHA CASA";
    $("#viewTitle").innerHTML = 'O que você tem<br class="mobile-break"> em casa?';
  } else if (view === "shoppingGrid") {
    $("#viewEyebrow").textContent = "SUPERMERCADO";
    $("#viewTitle").innerHTML = 'Suas compras,<br class="mobile-break"> do seu jeito.';
  } else {
    $("#viewEyebrow").textContent = "SUPERMERCADO";
    $("#viewTitle").innerHTML = 'Hora de ir<br class="mobile-break"> às compras.';
  }
}
function showPantry() { setView("pantry"); renderPantry(); }
function showShoppingGrid() { state.activeListId = null; setView("shoppingGrid"); renderListsGrid(); }
function openListDetail(id) {
  state.activeListId = id;
  state.detailCatFilter = "all";
  setView("shoppingDetail");
  renderDetail();
}

function updateSidebarCounts() {
  $("#listCount").textContent = state.data.shoppingLists.length;
  const alertCount = state.data.pantry.filter((p) => p.status !== "tem").length;
  $("#pantryAlertCount").hidden = alertCount === 0;
  $("#pantryAlertCount").textContent = alertCount;
}

/* ===================== STEPPERS DE QUANTIDADE (delegação global) ===================== */
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".qty-btn");
  if (!btn) return;
  const step = parseFloat(btn.dataset.step);

  if (btn.dataset.target) {
    // Steppers dos formulários de adicionar (pantryItemQty / itemQty)
    const input = document.getElementById(btn.dataset.target);
    const unitSelect = document.getElementById(btn.dataset.target.replace("Qty", "Unit"));
    const unit = unitSelect ? unitSelect.value : "un";
    const inc = QTY_STEP[unit] ?? 1;
    const current = parseFloat((input.value || "0").replace(",", ".")) || 0;
    const next = Math.max(0, +(current + step * inc).toFixed(2));
    input.value = formatQty(next);
    return;
  }

  if (btn.dataset.itemId) {
    const kind = btn.dataset.kind;
    const itemId = btn.dataset.itemId;
    if (kind === "pantry") {
      const item = state.data.pantry.find((p) => p.id === itemId);
      if (!item) return;
      const inc = QTY_STEP[item.unit] ?? 1;
      item.qty = Math.max(0, +(item.qty + step * inc).toFixed(2));
      save();
      renderPantry();
    } else if (kind === "shopping") {
      const list = activeList();
      const item = list?.items.find((i) => i.id === itemId);
      if (!item) return;
      const inc = QTY_STEP[item.unit] ?? 1;
      item.qty = Math.max(0, +(item.qty + step * inc).toFixed(2));
      save();
      updateSubtotalRow(item);
      updateTotalsDisplay(list);
    }
  }
});

/* ===================== MÁSCARA DE MOEDA ===================== */
function maskCurrencyValue(digitsOnly) {
  const cents = parseInt(digitsOnly || "0", 10);
  return { text: (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), value: cents / 100 };
}
function attachCurrencyMask(input, onChange) {
  input.addEventListener("input", () => {
    const digits = input.value.replace(/\D/g, "");
    const { text, value } = maskCurrencyValue(digits);
    input.value = text;
    input.dataset.value = value;
    if (onChange) onChange(value);
  });
}

/* ===================== MINHA CASA (ESTOQUE) ===================== */
function renderPantryFilters() {
  const catWrap = $("#pantryCategoryFilters");
  catWrap.innerHTML = '<button class="filter active" data-cat="all">Todos</button>';
  CATEGORIES.forEach((c) => {
    const b = document.createElement("button");
    b.className = "filter";
    b.dataset.cat = c;
    b.textContent = c;
    catWrap.append(b);
  });
  catWrap.querySelectorAll(".filter").forEach((b) => {
    b.classList.toggle("active", b.dataset.cat === state.pantryCatFilter);
    b.onclick = () => { state.pantryCatFilter = b.dataset.cat; renderPantry(); };
  });
  $$("#pantryStatusFilters .filter").forEach((b) => {
    b.classList.toggle("active", b.dataset.status === state.pantryStatusFilter);
    b.onclick = () => { state.pantryStatusFilter = b.dataset.status; renderPantry(); };
  });
}

function cyclePantryStatus(item) {
  const idx = PANTRY_STATUS_ORDER.indexOf(item.status);
  item.status = PANTRY_STATUS_ORDER[(idx + 1) % PANTRY_STATUS_ORDER.length];
  item.updatedAt = Date.now();
  save();
  renderPantry();
}

function renderPantry() {
  renderPantryFilters();
  const container = $("#pantryContainer");
  container.innerHTML = "";
  const all = state.data.pantry;
  $("#pantryCount").textContent = `${all.length} ${all.length === 1 ? "item" : "itens"}`;
  const shown = all.filter((p) =>
    (state.pantryCatFilter === "all" || p.category === state.pantryCatFilter) &&
    (state.pantryStatusFilter === "all" || p.status === state.pantryStatusFilter)
  );
  $("#emptyPantry").hidden = all.length > 0;

  if (shown.length) {
    const wrap = document.createElement("div");
    wrap.className = "item-list";
    shown.forEach((item) => {
      const row = document.createElement("div");
      row.className = "item-row";

      const dot = document.createElement("button");
      dot.className = `status-dot s-${item.status}`;
      dot.type = "button";
      dot.title = PANTRY_STATUS_LABEL[item.status] + " — clique para mudar";
      dot.setAttribute("aria-label", PANTRY_STATUS_LABEL[item.status]);
      dot.textContent = PANTRY_STATUS_ICON[item.status];
      dot.onclick = () => cyclePantryStatus(item);

      const info = document.createElement("div");
      info.className = "item-info";
      const name = document.createElement("span");
      name.className = "item-name";
      name.textContent = item.name;
      const sub = document.createElement("div");
      sub.className = "item-sub";
      sub.innerHTML = `<span>${item.category}</span><span>${formatQty(item.qty)} ${item.unit}</span>` + (item.note ? `<span>${escapeHtml(item.note)}</span>` : "");
      info.append(name, sub);

      row.append(dot, info);

      if (item.status !== "tem") {
        const sendBtn = document.createElement("button");
        sendBtn.className = "pantry-send";
        sendBtn.type = "button";
        sendBtn.textContent = "📤 Enviar p/ lista";
        sendBtn.onclick = () => openChooseListDialog([item], `Enviar "${item.name}" para a lista de compras.`);
        row.append(sendBtn);
      }

      const remove = document.createElement("button");
      remove.className = "remove-item";
      remove.type = "button";
      remove.title = "Remover produto";
      remove.textContent = "×";
      remove.onclick = () => {
        state.data.pantry = state.data.pantry.filter((p) => p.id !== item.id);
        save();
        renderPantry();
        toast("Produto removido");
      };
      row.append(remove);

      wrap.append(row);
    });
    container.append(wrap);
  }
}

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

/* ===================== SUPERMERCADO: GRADE DE LISTAS ===================== */
const GRID_ICONS = ["🛒", "🥑", "🏡", "🧺", "🥦", "🛍️"];
function renderListsGrid() {
  const grid = $("#listGrid");
  grid.innerHTML = "";
  $("#emptyLists").hidden = state.data.shoppingLists.length > 0;
  state.data.shoppingLists.forEach((list, i) => {
    const total = list.items.length;
    const resolved = list.items.filter((x) => x.status === "comprado" || x.status === "semelhante").length;
    const pct = total ? Math.round((resolved / total) * 100) : 0;
    const card = document.createElement("button");
    card.className = "list-card";
    card.type = "button";
    card.innerHTML = `<div class="card-top"><span class="card-emoji">${GRID_ICONS[i % GRID_ICONS.length]}</span><span class="card-arrow">↗</span></div><h3></h3><div class="card-meta">${total} ${total === 1 ? "item" : "itens"} · ${resolved} resolvidos</div><div class="mini-track"><div style="width:${pct}%"></div></div><div class="card-bottom"><span>${pct}% concluído</span><span>${dateText()}</span></div>`;
    card.querySelector("h3").textContent = list.name;
    card.addEventListener("click", () => openListDetail(list.id));
    grid.append(card);
  });
}

function createList(name) {
  const list = { id: uid(), name, createdAt: Date.now(), items: [] };
  state.data.shoppingLists.unshift(list);
  save();
  return list;
}

/* ===================== SUPERMERCADO: DETALHE DA LISTA ===================== */
function renderDetailFilters(list) {
  const wrap = $("#categoryFilters");
  wrap.innerHTML = '<button class="filter active" data-filter="all">Todos</button>';
  CATEGORIES.forEach((c) => {
    const b = document.createElement("button");
    b.className = "filter";
    b.dataset.filter = c;
    b.textContent = c;
    wrap.append(b);
  });
  wrap.querySelectorAll(".filter").forEach((b) => {
    b.classList.toggle("active", b.dataset.filter === state.detailCatFilter);
    b.onclick = () => { state.detailCatFilter = b.dataset.filter; renderDetail(); };
  });
}

function cycleShoppingStatus(item) {
  const idx = SHOP_STATUS_ORDER.indexOf(item.status);
  item.status = SHOP_STATUS_ORDER[(idx + 1) % SHOP_STATUS_ORDER.length];
  if (item.status !== "semelhante") item.substitute = "";

  // Integração: ao marcar como comprado/semelhante, atualiza o estoque da Minha Casa
  if ((item.status === "comprado" || item.status === "semelhante") && item.pantryRefId) {
    const pantryItem = state.data.pantry.find((p) => p.id === item.pantryRefId);
    if (pantryItem && pantryItem.status !== "tem") {
      pantryItem.status = "tem";
      pantryItem.updatedAt = Date.now();
    }
  }
  save();
  renderDetail();
}

function updateSubtotalRow(item) {
  const el = document.getElementById(`subtotal-${item.id}`);
  if (el) el.textContent = formatBRL((item.price || 0) * item.qty);
}
function updateTotalsDisplay(list) {
  const totalSpent = list.items.filter((i) => i.status === "comprado" || i.status === "semelhante").reduce((s, i) => s + (i.price || 0) * i.qty, 0);
  const totalEstimated = list.items.reduce((s, i) => s + (i.price || 0) * i.qty, 0);
  $("#totalSpent").textContent = formatBRL(totalSpent);
  $("#totalEstimated").textContent = formatBRL(totalEstimated);
}

function renderDetail() {
  const list = activeList();
  if (!list) return showShoppingGrid();

  renderDetailFilters(list);

  const total = list.items.length;
  const resolved = list.items.filter((x) => x.status === "comprado" || x.status === "semelhante").length;
  const pct = total ? Math.round((resolved / total) * 100) : 0;
  $("#detailTitle").textContent = list.name;
  $("#progressNumber").textContent = pct + "%";
  $("#progressBar").style.width = pct + "%";
  $("#progressCaption").textContent = `${resolved} de ${total} ${total === 1 ? "item" : "itens"} resolvidos`;
  $("#itemsCount").textContent = `${total} ${total === 1 ? "item" : "itens"}`;
  updateTotalsDisplay(list);

  const container = $("#itemsContainer");
  container.innerHTML = "";
  const shown = list.items.filter((x) => state.detailCatFilter === "all" || x.category === state.detailCatFilter);
  $("#emptyItems").hidden = total > 0;

  if (shown.length) {
    const wrap = document.createElement("div");
    wrap.className = "item-list";
    shown.forEach((item) => {
      const row = document.createElement("div");
      row.className = "item-row" + (item.status === "comprado" || item.status === "semelhante" ? " resolved" : "");

      const dot = document.createElement("button");
      dot.className = `status-dot s-${item.status}`;
      dot.type = "button";
      dot.title = SHOP_STATUS_LABEL[item.status] + " — clique para mudar";
      dot.setAttribute("aria-label", SHOP_STATUS_LABEL[item.status]);
      dot.textContent = SHOP_STATUS_ICON[item.status];
      dot.onclick = () => cycleShoppingStatus(item);

      const info = document.createElement("div");
      info.className = "item-info";
      const name = document.createElement("span");
      name.className = "item-name";
      name.textContent = item.name;
      const sub = document.createElement("div");
      sub.className = "item-sub";
      sub.textContent = item.category;
      info.append(name, sub);

      const qtyStepper = document.createElement("div");
      qtyStepper.className = "qty-stepper";
      qtyStepper.style.height = "32px";
      qtyStepper.innerHTML = `<button type="button" class="qty-btn" data-step="-1" data-kind="shopping" data-item-id="${item.id}">−</button><span class="qty" style="border-radius:0;flex:1;text-align:center">${formatQty(item.qty)} ${item.unit}</span><button type="button" class="qty-btn" data-step="1" data-kind="shopping" data-item-id="${item.id}">＋</button>`;

      const priceInput = document.createElement("input");
      priceInput.className = "substitute-input";
      priceInput.style.width = "90px";
      priceInput.inputMode = "decimal";
      priceInput.placeholder = "R$ 0,00";
      priceInput.value = item.price != null ? item.price.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
      attachCurrencyMask(priceInput, (value) => {
        item.price = value;
        save();
        updateSubtotalRow(item);
        updateTotalsDisplay(list);
      });

      const subtotal = document.createElement("span");
      subtotal.className = "price-badge";
      subtotal.id = `subtotal-${item.id}`;
      subtotal.textContent = formatBRL((item.price || 0) * item.qty);

      row.append(dot, info, qtyStepper, priceInput, subtotal);

      if (item.status === "semelhante") {
        const subInput = document.createElement("input");
        subInput.className = "substitute-input";
        subInput.placeholder = "O que você comprou no lugar?";
        subInput.value = item.substitute || "";
        subInput.maxLength = 60;
        subInput.oninput = () => { item.substitute = subInput.value; save(); };
        row.append(subInput);
      }

      const remove = document.createElement("button");
      remove.className = "remove-item";
      remove.type = "button";
      remove.title = "Remover item";
      remove.textContent = "×";
      remove.onclick = () => {
        list.items = list.items.filter((x) => x.id !== item.id);
        save();
        renderDetail();
        toast("Item removido");
      };
      row.append(remove);

      wrap.append(row);
    });
    container.append(wrap);
  }
  $("#clearDoneBtn").hidden = resolved === 0;
}

/* ===================== ENVIO MINHA CASA -> SUPERMERCADO ===================== */
let pendingSendItems = [];

function openChooseListDialog(items, summaryText) {
  pendingSendItems = items;
  $("#chooseListSummary").textContent = summaryText;
  const select = $("#chooseListSelect");
  select.innerHTML = '<option value="">— Nenhuma —</option>';
  state.data.shoppingLists.forEach((l) => {
    const opt = document.createElement("option");
    opt.value = l.id;
    opt.textContent = l.name;
    select.append(opt);
  });
  $("#chooseListNewName").value = "";
  $("#chooseListDialog").showModal();
}

function addItemsToList(list, items) {
  let added = 0, skipped = 0;
  items.forEach((src) => {
    const exists = list.items.some((i) => i.name.trim().toLowerCase() === src.name.trim().toLowerCase());
    if (exists) { skipped++; return; }
    list.items.push({
      id: uid(),
      name: src.name,
      category: src.category,
      unit: src.unit || "un",
      qty: src.qty || 1,
      price: null,
      status: "pendente",
      substitute: "",
      pantryRefId: src.id || null,
    });
    added++;
  });
  return { added, skipped };
}

/* ===================== EVENTOS: NAVEGAÇÃO ===================== */
$("#navPantry").onclick = showPantry;
$("#navShopping").onclick = showShoppingGrid;
$("#backBtn").onclick = showShoppingGrid;
$("#themeToggle").onclick = toggleTheme;

/* ===================== EVENTOS: MINHA CASA ===================== */
setupQtyStepperInputFormat("pantryItemQty");
function setupQtyStepperInputFormat(id) {
  const input = document.getElementById(id);
  if (!input) return;
  input.addEventListener("blur", () => {
    const n = parseFloat((input.value || "0").replace(",", ".")) || 0;
    input.value = formatQty(Math.max(0, n));
  });
}
setupQtyStepperInputFormat("itemQty");

$("#pantryAddForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#pantryItemName").value.trim();
  if (!name) return;
  const qty = Math.max(0, parseFloat(($("#pantryItemQty").value || "0").replace(",", ".")) || 1);
  state.data.pantry.push({
    id: uid(),
    name,
    category: $("#pantryItemCategory").value,
    unit: $("#pantryItemUnit").value,
    qty,
    status: "tem",
    note: "",
    updatedAt: Date.now(),
  });
  $("#pantryItemName").value = "";
  $("#pantryItemQty").value = "1";
  $("#pantryItemName").focus();
  save();
  renderPantry();
  toast("Produto adicionado à Minha Casa");
});

$("#pantryAddMissingBtn").onclick = () => {
  const items = state.data.pantry.filter((p) => p.status !== "tem");
  if (!items.length) { toast("Nenhum produto em falta ou acabando agora 🎉"); return; }
  openChooseListDialog(items, `${items.length} ${items.length === 1 ? "produto está" : "produtos estão"} em falta ou acabando.`);
};

/* ===================== EVENTOS: DIÁLOGO DE NOVA LISTA ===================== */
function openNewListDialog() {
  $("#listName").value = "";
  $("#listDialog").showModal();
  setTimeout(() => $("#listName").focus(), 50);
}
$("#newListBtn").onclick = openNewListDialog;
$("#emptyNewList").onclick = openNewListDialog;
$("#listForm").addEventListener("submit", (e) => {
  if (e.submitter?.value === "cancel") return;
  e.preventDefault();
  const name = $("#listName").value.trim();
  if (!name) return;
  $("#listDialog").close();
  const list = createList(name);
  toast("Lista criada!");
  openListDetail(list.id);
});

/* ===================== EVENTOS: DIÁLOGO ESCOLHER LISTA ===================== */
$("#chooseListForm").addEventListener("submit", (e) => {
  if (e.submitter?.value === "cancel") { pendingSendItems = []; return; }
  e.preventDefault();
  const newName = $("#chooseListNewName").value.trim();
  const selectedId = $("#chooseListSelect").value;
  let targetList = null;
  if (newName) targetList = createList(newName);
  else if (selectedId) targetList = state.data.shoppingLists.find((l) => l.id === selectedId);

  if (!targetList) { toast("Escolha uma lista ou crie uma nova."); return; }

  const { added, skipped } = addItemsToList(targetList, pendingSendItems);
  save();
  pendingSendItems = [];
  $("#chooseListDialog").close();
  toast(`${added} ${added === 1 ? "item enviado" : "itens enviados"}` + (skipped ? ` · ${skipped} já estava na lista` : ""));
  if (state.view === "shoppingDetail" && state.activeListId === targetList.id) renderDetail();
  if (state.view === "shoppingGrid") renderListsGrid();
});

/* ===================== EVENTOS: SUPERMERCADO ===================== */
$("#addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const list = activeList();
  if (!list) return;
  const name = $("#itemName").value.trim();
  if (!name) return;
  const qty = Math.max(0, parseFloat(($("#itemQty").value || "0").replace(",", ".")) || 1);
  const priceRaw = $("#itemPrice").dataset.value;
  list.items.push({
    id: uid(),
    name,
    category: $("#itemCategory").value,
    unit: $("#itemUnit").value,
    qty,
    price: priceRaw ? parseFloat(priceRaw) : null,
    status: "pendente",
    substitute: "",
    pantryRefId: null,
  });
  $("#itemName").value = "";
  $("#itemQty").value = "1";
  $("#itemPrice").value = "";
  delete $("#itemPrice").dataset.value;
  $("#itemName").focus();
  save();
  renderDetail();
  toast("Item adicionado à lista");
});
attachCurrencyMask($("#itemPrice"));

$("#clearDoneBtn").onclick = () => {
  const list = activeList();
  if (!list) return;
  list.items = list.items.filter((x) => x.status !== "comprado" && x.status !== "semelhante");
  save();
  renderDetail();
  toast("Itens resolvidos removidos");
};
$("#deleteListBtn").onclick = () => {
  const list = activeList();
  if (!list) return;
  if (confirm(`Excluir a lista "${list.name}"? Essa ação não pode ser desfeita.`)) {
    state.data.shoppingLists = state.data.shoppingLists.filter((x) => x.id !== list.id);
    save();
    showShoppingGrid();
    toast("Lista excluída");
  }
};

/* ===================== COMPARTILHAR ===================== */
async function shareText(title, text) {
  try {
    if (navigator.share) await navigator.share({ title, text });
    else { await navigator.clipboard.writeText(text); toast("Conteúdo copiado para compartilhar!"); }
  } catch (err) {
    if (err.name !== "AbortError") toast("Não foi possível compartilhar agora");
  }
}

$("#pantryShareBtn").onclick = () => {
  const lines = state.data.pantry.map((p) => `${{ tem: "🟢", acabando: "🟡", falta: "🔴" }[p.status]} ${p.name} — ${formatQty(p.qty)} ${p.unit} (${p.category})`);
  shareText("Minha Casa — Lista Fácil", `Minha Casa — ${dateTextLong()}\n\n` + (lines.join("\n") || "Nenhum produto cadastrado."));
};
$("#shareBtn").onclick = () => {
  const list = activeList();
  if (!list) return;
  const icon = { pendente: "⬜", comprado: "🟢", semelhante: "🔵", nao_tinha: "🔴" };
  const lines = list.items.map((i) => `${icon[i.status]} ${i.name} — ${formatQty(i.qty)} ${i.unit}` + (i.price ? ` — ${formatBRL(i.price * i.qty)}` : "") + (i.status === "semelhante" && i.substitute ? ` (comprei: ${i.substitute})` : ""));
  const totalSpent = list.items.filter((i) => i.status === "comprado" || i.status === "semelhante").reduce((s, i) => s + (i.price || 0) * i.qty, 0);
  shareText(list.name, `${list.name} — ${dateTextLong()}\n\n` + (lines.join("\n") || "Lista vazia.") + `\n\nTotal gasto: ${formatBRL(totalSpent)}`);
};

/* ===================== IMPRESSÃO ===================== */
function printSection(title, rows, totalLine) {
  const area = $("#printArea");
  const rowsHtml = rows.map((r) => `<tr><td>${r.icon}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.meta)}</td><td>${r.price || ""}</td></tr>`).join("");
  area.innerHTML = `<h1>${escapeHtml(title)}</h1><div class="print-date">${dateTextLong()}</div>
    <table><thead><tr><th></th><th>Produto</th><th>Qtd. / Categoria</th><th>Preço</th></tr></thead>
    <tbody>${rowsHtml || '<tr><td colspan="4">Nenhum item.</td></tr>'}</tbody>
    ${totalLine ? `<tfoot><tr><td colspan="3">${totalLine.label}</td><td>${totalLine.value}</td></tr></tfoot>` : ""}</table>`;
  window.print();
}

$("#pantryPrintBtn").onclick = () => {
  const icon = { tem: "🟢", acabando: "🟡", falta: "🔴" };
  const rows = state.data.pantry.map((p) => ({ icon: icon[p.status], name: p.name, meta: `${formatQty(p.qty)} ${p.unit} · ${p.category}` }));
  printSection("Minha Casa", rows, null);
};
$("#printBtn").onclick = () => {
  const list = activeList();
  if (!list) return;
  const icon = { pendente: "⬜", comprado: "🟢", semelhante: "🔵", nao_tinha: "🔴" };
  const rows = list.items.map((i) => ({ icon: icon[i.status], name: i.name, meta: `${formatQty(i.qty)} ${i.unit} · ${i.category}`, price: i.price ? formatBRL(i.price * i.qty) : "" }));
  const total = list.items.filter((i) => i.status === "comprado" || i.status === "semelhante").reduce((s, i) => s + (i.price || 0) * i.qty, 0);
  printSection(list.name, rows, { label: "Total gasto", value: formatBRL(total) });
};

/* ===================== EXPORTAR IMAGEM (PNG) ===================== */
function drawListImage(title, rows, totalLine) {
  const canvas = $("#pngCanvas");
  const padding = 28, lineHeight = 30, headerHeight = 86;
  const width = 640;
  const height = headerHeight + rows.length * lineHeight + (totalLine ? 50 : 0) + padding * 2;
  canvas.width = width;
  canvas.height = Math.max(height, 220);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#fff8f3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#ef7d2d";
  ctx.font = "800 24px Arial";
  ctx.fillText(title, padding, padding + 26);
  ctx.fillStyle = "#8a7d72";
  ctx.font = "13px Arial";
  ctx.fillText(dateTextLong(), padding, padding + 48);

  ctx.strokeStyle = "#efe2d4";
  ctx.beginPath(); ctx.moveTo(padding, padding + 62); ctx.lineTo(canvas.width - padding, padding + 62); ctx.stroke();

  let y = padding + 62 + lineHeight;
  ctx.font = "14px Arial";
  rows.forEach((r) => {
    ctx.fillStyle = "#2b241f";
    ctx.fillText(`${r.icon}  ${r.name}`, padding, y);
    ctx.fillStyle = "#8a7d72";
    ctx.font = "12px Arial";
    ctx.fillText(r.meta + (r.price ? `   ${r.price}` : ""), padding, y + 15);
    ctx.font = "14px Arial";
    y += lineHeight;
  });

  if (totalLine) {
    ctx.strokeStyle = "#efe2d4";
    ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(canvas.width - padding, y); ctx.stroke();
    ctx.fillStyle = "#2b241f";
    ctx.font = "800 15px Arial";
    ctx.fillText(`${totalLine.label}: ${totalLine.value}`, padding, y + 26);
  }
  return canvas;
}

async function exportImage(title, rows, totalLine, fileName) {
  const canvas = drawListImage(title, rows, totalLine);
  canvas.toBlob(async (blob) => {
    if (!blob) { toast("Não foi possível gerar a imagem."); return; }
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return; } catch (err) { if (err.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = fileName;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast("Imagem salva!");
  }, "image/png");
}

$("#pantryPngBtn").onclick = () => {
  const icon = { tem: "🟢", acabando: "🟡", falta: "🔴" };
  const rows = state.data.pantry.map((p) => ({ icon: icon[p.status], name: p.name, meta: `${formatQty(p.qty)} ${p.unit} · ${p.category}` }));
  exportImage("Minha Casa", rows, null, "minha-casa.png");
};
$("#pngBtn").onclick = () => {
  const list = activeList();
  if (!list) return;
  const icon = { pendente: "⬜", comprado: "🟢", semelhante: "🔵", nao_tinha: "🔴" };
  const rows = list.items.map((i) => ({ icon: icon[i.status], name: i.name, meta: `${formatQty(i.qty)} ${i.unit} · ${i.category}`, price: i.price ? formatBRL(i.price * i.qty) : "" }));
  const total = list.items.filter((i) => i.status === "comprado" || i.status === "semelhante").reduce((s, i) => s + (i.price || 0) * i.qty, 0);
  exportImage(list.name, rows, { label: "Total gasto", value: formatBRL(total) }, `${list.name}.png`);
};

/* ===================== INICIALIZAÇÃO ===================== */
initTheme();
save();
showPantry();
