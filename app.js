(() => {
  "use strict";

  const STORAGE_KEY = "ulan-money-tracker-v1";
  const IDB_NAME = "ulan-money-tracker";
  const IDB_STORE = "kv";

  const DEFAULT_EXPENSE = [
    "Еда",
    "Продукты",
    "Бензин",
    "Машина",
    "Жильё",
    "Связь",
    "Семья",
    "Здоровье",
    "Развлечения",
    "Долги",
    "Другое",
  ];
  const DEFAULT_INCOME = ["DoorDash", "Зарплата", "Другое"];
  const MONTHS = [
    "январь",
    "февраль",
    "март",
    "апрель",
    "май",
    "июнь",
    "июль",
    "август",
    "сентябрь",
    "октябрь",
    "ноябрь",
    "декабрь",
  ];
  const WEEKDAYS = [
    "воскресенье",
    "понедельник",
    "вторник",
    "среда",
    "четверг",
    "пятница",
    "суббота",
  ];

  const EMPTY_STORE = {
    transactions: [],
    customExpense: [],
    customIncome: [],
  };

  /** @type {{ mode: "idb" | "local" | "none", persistOk: boolean }} */
  let storage = { mode: "none", persistOk: false };
  /** @type {typeof EMPTY_STORE} */
  let store = cloneStore(EMPTY_STORE);
  let month = currentMonth();
  let txType = "expense";
  let editingId = null;
  let pendingId = null;
  let db = null;

  const $ = (id) => document.getElementById(id);

  function cloneStore(value) {
    return {
      transactions: value.transactions.map((t) => ({ ...t })),
      customExpense: [...value.customExpense],
      customIncome: [...value.customIncome],
    };
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function currentMonth() {
    return todayISO().slice(0, 7);
  }

  function isValidDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function parseLocalDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1 + delta, 1);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
  }

  function shiftDate(iso, delta) {
    const dt = parseLocalDate(iso);
    dt.setDate(dt.getDate() + delta);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  function monthLabel(ym) {
    const [y, m] = ym.split("-").map(Number);
    const name = MONTHS[(m || 1) - 1] || "";
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
  }

  function dayTitle(date, today) {
    if (date === today) return "Сегодня";
    if (date === shiftDate(today, -1)) return "Вчера";
    const dt = parseLocalDate(date);
    return `${dt.getDate()} ${MONTHS[dt.getMonth()] || ""}, ${WEEKDAYS[dt.getDay()] || ""}`;
  }

  function formatMoney(n) {
    const body = Math.abs(n).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return n < 0 ? `−$${body}` : `$${body}`;
  }

  function parseAmount(raw) {
    const cleaned = raw.trim().replace(/\s/g, "").replace(/\$/g, "").replace(",", ".");
    if (!cleaned) return null;
    const n = Number(cleaned);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.round(n * 100) / 100;
  }

  function newId() {
    return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function isTx(value) {
    return (
      value &&
      typeof value === "object" &&
      typeof value.id === "string" &&
      (value.type === "expense" || value.type === "income") &&
      typeof value.amount === "number" &&
      Number.isFinite(value.amount) &&
      value.amount > 0 &&
      typeof value.category === "string" &&
      typeof value.note === "string" &&
      typeof value.date === "string" &&
      isValidDate(value.date)
    );
  }

  function normalizeStore(raw) {
    if (!raw || typeof raw !== "object") return cloneStore(EMPTY_STORE);
    const transactions = Array.isArray(raw.transactions) ? raw.transactions.filter(isTx) : [];
    const customExpense = Array.isArray(raw.customExpense)
      ? raw.customExpense.filter((c) => typeof c === "string" && c.trim())
      : [];
    const customIncome = Array.isArray(raw.customIncome)
      ? raw.customIncome.filter((c) => typeof c === "string" && c.trim())
      : [];
    return { transactions, customExpense, customIncome };
  }

  function categoryList(type, current) {
    const base = type === "expense" ? DEFAULT_EXPENSE : DEFAULT_INCOME;
    const extra = type === "expense" ? current.customExpense : current.customIncome;
    const seen = new Set(base.map((c) => c.toLowerCase()));
    const out = [...base];
    for (const item of extra) {
      const name = item.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  }

  function sameTx(a, b) {
    return (
      a.date === b.date &&
      a.type === b.type &&
      a.amount === b.amount &&
      a.category === b.category &&
      a.note === b.note
    );
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("no idb"));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const next = req.result;
        if (!next.objectStoreNames.contains(IDB_STORE)) {
          next.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb open failed"));
    });
  }

  function idbOp(mode, fn) {
    return new Promise((resolve, reject) => {
      if (!db) {
        reject(new Error("no db"));
        return;
      }
      const tx = db.transaction(IDB_STORE, mode);
      const st = tx.objectStore(IDB_STORE);
      const req = fn(st);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb op failed"));
    });
  }

  async function probeIdb() {
    try {
      db = await openDb();
      const probe = `p-${Date.now()}`;
      await idbOp("readwrite", (st) => st.put(probe, "__probe__"));
      const got = await idbOp("readonly", (st) => st.get("__probe__"));
      await idbOp("readwrite", (st) => st.delete("__probe__"));
      return got === probe;
    } catch {
      db = null;
      return false;
    }
  }

  function probeLocal() {
    try {
      const key = "__ulan_probe__";
      localStorage.setItem(key, "1");
      const ok = localStorage.getItem(key) === "1";
      localStorage.removeItem(key);
      return ok;
    } catch {
      return false;
    }
  }

  async function loadFromIdb() {
    const raw = await idbOp("readonly", (st) => st.get(STORAGE_KEY));
    if (raw) return normalizeStore(raw);
    // Migrate a previous localStorage copy if one exists
    try {
      const legacy = localStorage.getItem(STORAGE_KEY);
      if (legacy) return normalizeStore(JSON.parse(legacy));
    } catch {
      /* ignore */
    }
    return cloneStore(EMPTY_STORE);
  }

  function loadFromLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneStore(EMPTY_STORE);
      return normalizeStore(JSON.parse(raw));
    } catch {
      return cloneStore(EMPTY_STORE);
    }
  }

  async function saveStore() {
    if (storage.mode === "idb") {
      await idbOp("readwrite", (st) => st.put(store, STORAGE_KEY));
      return true;
    }
    if (storage.mode === "local") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      return true;
    }
    return false;
  }

  async function persist() {
    try {
      const ok = await saveStore();
      storage.persistOk = ok;
    } catch {
      storage.persistOk = false;
    }
    $("persist-warning").hidden = storage.persistOk;
  }

  function csvDelim(line) {
    let commas = 0;
    let semis = 0;
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && ch === ",") commas += 1;
      else if (!inQuotes && ch === ";") semis += 1;
    }
    return semis > commas ? ";" : ",";
  }

  function splitCsvLine(line, delim) {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            cur += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }

  function csvEscape(value) {
    if (/[",\n\r;]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
    return value;
  }

  function parseType(raw) {
    const v = raw.trim().toLowerCase();
    if (v === "доход" || v === "income" || v === "доходы") return "income";
    if (v === "расход" || v === "expense" || v === "расходы") return "expense";
    return null;
  }

  function exportCsv(transactions) {
    const header = "дата,тип,сумма,категория,заметка,id";
    const rows = transactions.map((t) =>
      [
        t.date,
        t.type === "income" ? "Доход" : "Расход",
        t.amount.toFixed(2),
        csvEscape(t.category),
        csvEscape(t.note),
        csvEscape(t.id),
      ].join(",")
    );
    return `\uFEFF${[header, ...rows].join("\n")}`;
  }

  function importCsv(text) {
    const raw = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const lines = raw
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return { txs: [], error: "Файл пустой." };
    const first = lines[0];
    const delim = csvDelim(first);
    const headerCells = splitCsvLine(first, delim).map((c) => c.trim().toLowerCase());
    const looksHeader = ["date", "дата", "amount", "сумма", "type", "тип"].some((name) =>
      headerCells.includes(name)
    );
    const idxOf = (names) => {
      for (const name of names) {
        const i = headerCells.indexOf(name);
        if (i >= 0) return i;
      }
      return -1;
    };
    const iDate = looksHeader ? idxOf(["date", "дата"]) : 0;
    const iType = looksHeader ? idxOf(["type", "тип"]) : 1;
    const iAmount = looksHeader ? idxOf(["amount", "сумма"]) : 2;
    const iCat = looksHeader ? idxOf(["category", "категория"]) : 3;
    const iNote = looksHeader ? idxOf(["note", "заметка", "примечание"]) : 4;
    const iId = looksHeader ? idxOf(["id"]) : 5;
    if (iDate < 0 || iType < 0 || iAmount < 0 || iCat < 0) {
      return { txs: [], error: "Нужен CSV с колонками: дата, тип, сумма, категория." };
    }
    const start = looksHeader ? 1 : 0;
    const txs = [];
    for (let i = start; i < lines.length; i += 1) {
      const cells = splitCsvLine(lines[i], delim);
      const date = (cells[iDate] || "").trim();
      const typ = parseType(cells[iType] || "");
      const amount = parseAmount(cells[iAmount] || "");
      const category = (cells[iCat] || "").trim();
      const note = iNote >= 0 ? (cells[iNote] || "").trim() : "";
      const idRaw = iId >= 0 ? (cells[iId] || "").trim() : "";
      if (!isValidDate(date) || typ === null || amount === null || !category) continue;
      txs.push({
        id: idRaw || newId(),
        type: typ,
        amount,
        category,
        note,
        date,
      });
    }
    if (txs.length === 0) return { txs: [], error: "В файле нет понятных записей." };
    return { txs, error: null };
  }

  function downloadCsv(text, filename) {
    try {
      const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return true;
    } catch {
      return false;
    }
  }

  function setText(node, value) {
    node.textContent = value;
  }

  function showError(message) {
    const el = $("form-error");
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.textContent = message;
  }

  function renderChips() {
    const box = $("categories");
    box.replaceChildren();
    const cats = categoryList(txType, store);
    for (const cat of cats) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (cat === selectedCategory() ? " on" : "");
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        box.dataset.value = cat;
        renderChips();
      });
      box.appendChild(btn);
    }
    if (!cats.includes(box.dataset.value || "")) box.dataset.value = "";
  }

  function selectedCategory() {
    return $("categories").dataset.value || "";
  }

  function resetForm(keepType) {
    $("amount").value = "";
    $("categories").dataset.value = "";
    $("note").value = "";
    $("date").value = todayISO();
    editingId = null;
    showError("");
    $("custom-category-row").hidden = true;
    $("add-category-btn").hidden = false;
    $("custom-category").value = "";
    $("form-heading").textContent = "Новая запись";
    $("submit").textContent = "Добавить";
    $("cancel-edit").hidden = true;
    if (!keepType) setType("expense");
    else renderChips();
  }

  function setType(next) {
    txType = next;
    $("type-expense").classList.toggle("on", next === "expense");
    $("type-income").classList.toggle("on", next === "income");
    $("type-expense").setAttribute("aria-pressed", String(next === "expense"));
    $("type-income").setAttribute("aria-pressed", String(next === "income"));
    $("categories").dataset.value = "";
    $("custom-category-row").hidden = true;
    $("add-category-btn").hidden = false;
    renderChips();
  }

  function monthTx() {
    return store.transactions
      .filter((t) => t.date.slice(0, 7) === month)
      .sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return a.id < b.id ? 1 : -1;
      });
  }

  function renderMonth() {
    setText($("month-label"), monthLabel(month));
    const items = monthTx();
    const hasAny = store.transactions.length > 0;
    const empty = $("empty-month");
    const totals = $("totals");
    if (items.length === 0) {
      totals.hidden = true;
      empty.hidden = false;
      empty.textContent = hasAny
        ? `В месяце «${monthLabel(month)}» записей нет. Добавьте сумму выше или выберите другой месяц.`
        : "Пока нет ни одной записи. Добавьте первый доход или расход выше — всё сохранится на этом устройстве.";
      $("breakdown-section").hidden = true;
      $("savings-section").hidden = true;
      $("tx-section").hidden = true;
      $("tx-list").replaceChildren();
      return;
    }
    empty.hidden = true;
    totals.hidden = false;

    let income = 0;
    let expense = 0;
    let doorDash = 0;
    let gasCar = 0;
    const byCat = new Map();
    for (const t of items) {
      if (t.type === "income") {
        income += t.amount;
        if (t.category === "DoorDash") doorDash += t.amount;
      } else {
        expense += t.amount;
        byCat.set(t.category, (byCat.get(t.category) || 0) + t.amount);
        if (t.category === "Бензин" || t.category === "Машина") gasCar += t.amount;
      }
    }
    const balance = income - expense;
    const netDd = doorDash - gasCar;

    setText($("income-total"), formatMoney(income));
    setText($("expense-total"), formatMoney(expense));
    setText($("balance-total"), formatMoney(balance));
    setText($("doordash-total"), formatMoney(netDd));
    $("balance-total").className = "metric-value " + (balance >= 0 ? "income" : "expense");
    $("doordash-total").className = "metric-value " + (netDd >= 0 ? "income" : "expense");

    const breakdown = [...byCat.entries()]
      .map(([label, value]) => ({
        label,
        value,
        pct: expense > 0 ? (value / expense) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);

    const section = $("breakdown-section");
    const box = $("breakdown");
    if (breakdown.length === 0) {
      section.hidden = true;
      box.replaceChildren();
    } else {
      section.hidden = false;
      box.replaceChildren();
      const max = breakdown[0].value || 0;
      for (const item of breakdown) {
        const row = document.createElement("div");
        row.className = "bar";
        const top = document.createElement("div");
        top.className = "bar-top";
        const name = document.createElement("span");
        name.textContent = item.label;
        const meta = document.createElement("span");
        meta.className = "bar-meta";
        meta.textContent = `${Math.round(item.pct)}% · ${formatMoney(item.value)}`;
        top.append(name, meta);
        const track = document.createElement("div");
        track.className = "track";
        const fill = document.createElement("div");
        fill.className = "fill expense";
        fill.style.width = `${max > 0 ? (item.value / max) * 100 : 0}%`;
        track.append(fill);
        row.append(top, track);
        box.append(row);
      }
    }

    const savings = $("savings-section");
    if (income > 0) {
      savings.hidden = false;
      const saved = income - expense;
      const pct = (saved / income) * 100;
      const barPct = Math.max(0, Math.min(pct, 100));
      const status = $("savings-status");
      const fill = $("savings-fill");
      fill.style.width = `${barPct}%`;
      fill.className = "fill";
      if (saved < 0) {
        status.textContent = "Расходы выше доходов — в этом месяце ничего не отложено";
        fill.classList.add("bad");
      } else if (pct >= 10) {
        status.textContent = `Отложено ${Math.round(pct)}% — цель 10% достигнута`;
        fill.classList.add("good");
      } else {
        status.textContent = `Отложено ${Math.round(pct)}% дохода`;
      }
    } else {
      savings.hidden = true;
    }

    renderList(items);
  }

  function renderList(items) {
    const section = $("tx-section");
    const list = $("tx-list");
    section.hidden = false;
    list.replaceChildren();
    const today = todayISO();
    const groups = [];
    const map = new Map();
    for (const t of items) {
      if (!map.has(t.date)) {
        const arr = [];
        map.set(t.date, arr);
        groups.push([t.date, arr]);
      }
      map.get(t.date).push(t);
    }
    for (const [date, txs] of groups) {
      const day = document.createElement("div");
      day.className = "day";
      const title = document.createElement("div");
      title.className = "day-title";
      title.textContent = dayTitle(date, today);
      day.append(title);
      for (const tx of txs) {
        day.append(renderTx(tx));
      }
      list.append(day);
    }
  }

  function renderTx(tx) {
    const row = document.createElement("div");
    row.className = "tx";
    const top = document.createElement("div");
    top.className = "tx-top";
    const cat = document.createElement("span");
    cat.className = "tx-cat";
    cat.textContent = tx.category;
    const amt = document.createElement("span");
    amt.className = "tx-amt " + (tx.type === "income" ? "income" : "expense");
    amt.textContent = tx.type === "income" ? `+${formatMoney(tx.amount)}` : `−${formatMoney(tx.amount)}`;
    top.append(cat, amt);
    row.append(top);
    if (tx.note) {
      const note = document.createElement("div");
      note.className = "tx-note";
      note.textContent = tx.note;
      row.append(note);
    }
    if (pendingId === tx.id) {
      const confirm = document.createElement("div");
      confirm.className = "confirm";
      confirm.textContent = "Удалить эту запись? Её нельзя будет вернуть.";
      const actions = document.createElement("div");
      actions.className = "row";
      const yes = document.createElement("button");
      yes.type = "button";
      yes.className = "btn btn-danger";
      yes.textContent = "Удалить";
      yes.addEventListener("click", () => confirmDelete(tx.id));
      const no = document.createElement("button");
      no.type = "button";
      no.className = "btn";
      no.textContent = "Отмена";
      no.addEventListener("click", () => {
        pendingId = null;
        renderMonth();
      });
      actions.append(yes, no);
      row.append(confirm, actions);
    } else {
      const actions = document.createElement("div");
      actions.className = "row";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "btn";
      edit.textContent = "Изменить";
      edit.addEventListener("click", () => startEdit(tx));
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn btn-danger";
      del.textContent = "Удалить";
      del.addEventListener("click", () => {
        pendingId = tx.id;
        renderMonth();
      });
      actions.append(edit, del);
      row.append(actions);
    }
    return row;
  }

  async function commitStore() {
    await persist();
    renderChips();
    renderMonth();
  }

  function addCustomCategory() {
    const name = $("custom-category").value.trim();
    if (!name) {
      showError("Введите название категории.");
      return;
    }
    if (name.length > 30) {
      showError("Название категории — до 30 символов.");
      return;
    }
    const existing = categoryList(txType, store).find((c) => c.toLowerCase() === name.toLowerCase());
    if (existing) {
      $("categories").dataset.value = existing;
    } else if (txType === "expense") {
      store.customExpense = [...store.customExpense, name];
      $("categories").dataset.value = name;
    } else {
      store.customIncome = [...store.customIncome, name];
      $("categories").dataset.value = name;
    }
    $("custom-category-row").hidden = true;
    $("add-category-btn").hidden = false;
    $("custom-category").value = "";
    showError("");
    persist();
    renderChips();
  }

  function submit() {
    const parsed = parseAmount($("amount").value);
    if (parsed === null) {
      showError("Укажите сумму больше нуля.");
      return;
    }
    const category = selectedCategory();
    if (!category) {
      showError("Выберите категорию.");
      return;
    }
    const date = $("date").value;
    if (!isValidDate(date)) {
      showError("Проверьте дату.");
      return;
    }
    const entry = {
      id: editingId || newId(),
      type: txType,
      amount: parsed,
      category,
      note: $("note").value.trim(),
      date,
    };
    if (editingId) {
      store.transactions = store.transactions.map((t) => (t.id === editingId ? entry : t));
    } else {
      store.transactions = [...store.transactions, entry];
    }
    month = date.slice(0, 7);
    resetForm(true);
    commitStore();
  }

  function startEdit(tx) {
    editingId = tx.id;
    setType(tx.type);
    $("amount").value = String(tx.amount);
    $("categories").dataset.value = tx.category;
    $("note").value = tx.note;
    $("date").value = tx.date;
    showError("");
    pendingId = null;
    month = tx.date.slice(0, 7);
    $("form-heading").textContent = "Изменить запись";
    $("submit").textContent = "Сохранить";
    $("cancel-edit").hidden = false;
    renderChips();
    renderMonth();
    $("amount").focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function confirmDelete(id) {
    store.transactions = store.transactions.filter((t) => t.id !== id);
    if (editingId === id) resetForm(true);
    pendingId = null;
    commitStore();
  }

  function onExport() {
    const text = exportCsv(store.transactions);
    const ok = downloadCsv(text, `uchet-deneg-${todayISO()}.csv`);
    const note = $("backup-note");
    const fallback = $("csv-fallback");
    note.hidden = false;
    if (ok) {
      fallback.hidden = true;
      fallback.value = "";
      note.textContent = "Файл CSV скачан. Сохраните его в Файлах телефона.";
    } else {
      fallback.hidden = false;
      fallback.value = text.replace(/^\uFEFF/, "");
      note.textContent = "Скачивание не сработало. Скопируйте текст ниже и сохраните как файл .csv.";
    }
  }

  function applyImport(text) {
    const result = importCsv(text);
    const note = $("backup-note");
    note.hidden = false;
    if (result.error) {
      note.textContent = result.error;
      return;
    }
    const byId = new Map(store.transactions.map((t) => [t.id, t]));
    let added = 0;
    const nextCustomExpense = [...store.customExpense];
    const nextCustomIncome = [...store.customIncome];
    const knownExpense = new Set(categoryList("expense", store).map((c) => c.toLowerCase()));
    const knownIncome = new Set(categoryList("income", store).map((c) => c.toLowerCase()));
    for (const tx of result.txs) {
      const existing = byId.get(tx.id);
      if (existing) {
        byId.set(tx.id, tx);
        continue;
      }
      if ([...byId.values()].some((t) => sameTx(t, tx))) continue;
      byId.set(tx.id, tx);
      added += 1;
      const key = tx.category.toLowerCase();
      if (tx.type === "expense" && !knownExpense.has(key)) {
        nextCustomExpense.push(tx.category);
        knownExpense.add(key);
      }
      if (tx.type === "income" && !knownIncome.has(key)) {
        nextCustomIncome.push(tx.category);
        knownIncome.add(key);
      }
    }
    store = {
      transactions: [...byId.values()],
      customExpense: nextCustomExpense,
      customIncome: nextCustomIncome,
    };
    note.textContent =
      added > 0 ? `Добавлено записей: ${added}.` : "Новых записей нет — эти данные уже есть.";
    commitStore();
  }

  function isStandalone() {
    return (
      window.navigator.standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches
    );
  }

  function shouldHintSafari() {
    if (isStandalone()) return false;
    const ua = navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!isIOS) return false;
    const isSafari =
      /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS|Grok|Instagram|FBAN|FBAV|Line\//.test(ua);
    return !isSafari;
  }

  function bind() {
    $("type-expense").addEventListener("click", () => setType("expense"));
    $("type-income").addEventListener("click", () => setType("income"));
    $("add-category-btn").addEventListener("click", () => {
      $("add-category-btn").hidden = true;
      $("custom-category-row").hidden = false;
      $("custom-category").focus();
    });
    $("custom-category-add").addEventListener("click", addCustomCategory);
    $("custom-category-cancel").addEventListener("click", () => {
      $("custom-category-row").hidden = true;
      $("add-category-btn").hidden = false;
      $("custom-category").value = "";
    });
    $("submit").addEventListener("click", submit);
    $("cancel-edit").addEventListener("click", () => resetForm(true));
    $("month-prev").addEventListener("click", () => {
      month = shiftMonth(month, -1);
      renderMonth();
    });
    $("month-next").addEventListener("click", () => {
      month = shiftMonth(month, 1);
      renderMonth();
    });
    $("export-btn").addEventListener("click", onExport);
    $("import-btn").addEventListener("click", () => $("import-file").click());
    $("import-file").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") applyImport(reader.result);
        else {
          $("backup-note").hidden = false;
          $("backup-note").textContent = "Не получилось прочитать файл.";
        }
      };
      reader.onerror = () => {
        $("backup-note").hidden = false;
        $("backup-note").textContent = "Не получилось прочитать файл.";
      };
      reader.readAsText(file);
    });
    ["amount", "note", "custom-category", "date"].forEach((id) => {
      $(id).addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (id === "custom-category") addCustomCategory();
          else submit();
        }
      });
    });
  }

  async function init() {
    bind();
    $("date").value = todayISO();
    $("safari-hint").hidden = !shouldHintSafari();

    if (await probeIdb()) {
      storage = { mode: "idb", persistOk: true };
      store = await loadFromIdb();
    } else if (probeLocal()) {
      storage = { mode: "local", persistOk: true };
      store = loadFromLocal();
    } else {
      storage = { mode: "none", persistOk: false };
      store = cloneStore(EMPTY_STORE);
    }
    $("persist-warning").hidden = storage.persistOk;
    renderChips();
    renderMonth();
    if (storage.persistOk) {
      try {
        await saveStore();
      } catch {
        storage.persistOk = false;
        $("persist-warning").hidden = false;
      }
    }

    if ("serviceWorker" in navigator) {
      try {
        await navigator.serviceWorker.register("./sw.js");
      } catch {
        /* offline cache is optional */
      }
    }
  }

  init();
})();
