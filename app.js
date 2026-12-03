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
  const DEFAULT_INCOME = ["Подработка", "Зарплата", "Другое"];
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

  const QUOTES = [
    { text: "Цена — это то, что ты платишь. Ценность — это то, что ты получаешь.", author: "Уоррен Баффетт" },
    { text: "Правило первое: никогда не теряй деньги. Правило второе: не забывай правило первое.", author: "Уоррен Баффетт" },
    { text: "Кто-то сегодня сидит в тени, потому что кто-то давно посадил дерево.", author: "Уоррен Баффетт" },
    { text: "Бойся, когда другие жадничают, и жадничай, когда другие боятся.", author: "Уоррен Баффетт" },
    { text: "Куда лучше купить прекрасную компанию по справедливой цене, чем посредственную — по прекрасной.", author: "Уоррен Баффетт" },
    { text: "Риск появляется там, где не понимаешь, что делаешь.", author: "Уоррен Баффетт" },
    { text: "Наш любимый срок владения — навсегда.", author: "Уоррен Баффетт" },
    { text: "Если не готов владеть акцией десять лет, не думай владеть ею и десять минут.", author: "Уоррен Баффетт" },
    { text: "Носки или акции: я люблю покупать хороший товар, когда он подешевел.", author: "Уоррен Баффетт" },
    { text: "Удачи редки. Когда сыплется золото, подставляй ведро, а не напёрсток.", author: "Уоррен Баффетт" },
    { text: "Фондовый рынок — перевалочный пункт: деньги переходят от деятельных к терпеливым.", author: "Уоррен Баффетт" },
    { text: "Помни: время — деньги.", author: "Бенджамин Франклин" },
    { text: "Помни: кредит — это тоже деньги.", author: "Бенджамин Франклин" },
    { text: "Деньги умеют рождать деньги, а те — рождать ещё.", author: "Бенджамин Франклин" },
    { text: "Остерегайся мелких трат: небольшая течь топит большой корабль.", author: "Бенджамин Франклин" },
    { text: "Купишь ненужное — скоро придётся продать необходимое.", author: "Бенджамин Франклин" },
    { text: "Кто занимает, тот и горе берёт.", author: "Бенджамин Франклин" },
    { text: "Хочешь узнать цену деньгам — попробуй занять.", author: "Бенджамин Франклин" },
    { text: "Путь к достатку прям, как путь на рынок: труд и бережливость.", author: "Бенджамин Франклин" },
    { text: "Хочешь быть богатым — думай не только как получить, но и как сберечь.", author: "Бенджамин Франклин" },
    { text: "Сбережённое пенни — это два пенни чистыми.", author: "Бенджамин Франклин" },
    { text: "Цену воде узнают, когда колодец пересыхает.", author: "Бенджамин Франклин" },
    { text: "Из малого складывается большое.", author: "Бенджамин Франклин" },
    { text: "Глупо тратить деньги на покупку, о которой пожалеешь.", author: "Бенджамин Франклин" },
    { text: "Влез в долг — отдал другому власть над своей свободой.", author: "Бенджамин Франклин" },
    { text: "Лучше лечь спать без ужина, чем проснуться в долгах.", author: "Бенджамин Франклин" },
    { text: "Доход может быть случайным, расход же постоянен.", author: "Бенджамин Франклин" },
    { text: "Труд платит долги, отчаяние их растит.", author: "Бенджамин Франклин" },
    { text: "С деньгами хорошо получается не у самых умных, а у тех, кто умеет себя вести.", author: "Морган Хаузел" },
    { text: "Высшая форма богатства — проснуться и сказать: сегодня я волен делать что хочу.", author: "Морган Хаузел" },
    { text: "Богатство — это то, чего не видно.", author: "Морган Хаузел" },
    { text: "Сбережения — зазор между самолюбием и доходом.", author: "Морган Хаузел" },
    { text: "Труднее всего в деньгах — перестать отодвигать черту «мне мало».", author: "Морган Хаузел" },
    { text: "Заработать и сохранить — разные умения.", author: "Морган Хаузел" },
    { text: "Твоими покупками никто не восхищается так, как ты сам.", author: "Морган Хаузел" },
    { text: "Богатство в том, чтобы не тратить деньги, которые у тебя есть.", author: "Морган Хаузел" },
    { text: "Часть всего заработка должна оставаться твоей.", author: "Джордж Клейсон" },
    { text: "Сначала заплати себе: откладывай не меньше десятой доли.", author: "Джордж Клейсон" },
    { text: "Богатство, как дерево, растёт из маленького семени.", author: "Джордж Клейсон" },
    { text: "Каждая сбережённая монета работает на тебя, а её заработок — тоже.", author: "Джордж Клейсон" },
    { text: "Заставь своё золото приносить новое золото.", author: "Джордж Клейсон" },
    { text: "«Необходимые» расходы вырастут до размера дохода, если их не сдерживать.", author: "Джордж Клейсон" },
    { text: "Не путай нужды с желаниями.", author: "Джордж Клейсон" },
    { text: "Возможность не ждёт тех, кто к ней не готов.", author: "Джордж Клейсон" },
    { text: "Где есть решимость, найдётся и путь.", author: "Джордж Клейсон" },
    { text: "Золото уходит от того, кто вкладывает его в дело, которого не понимает.", author: "Джордж Клейсон" },
    { text: "Главный враг инвестора — часто он сам.", author: "Бенджамин Грэм" },
    { text: "На короткой дистанции рынок голосует, на длинной — взвешивает.", author: "Бенджамин Грэм" },
    { text: "Инвестиция обещает сохранность капитала и достойный доход после серьёзного разбора. Остальное — спекуляция.", author: "Бенджамин Грэм" },
    { text: "Сносный результат в инвестициях получить легче, чем кажется. Выдающийся — труднее.", author: "Бенджамин Грэм" },
    { text: "Разумный инвестор продаёт оптимистам и покупает у пессимистов.", author: "Бенджамин Грэм" },
    { text: "Первое правило сложного процента: не прерывай его без нужды.", author: "Чарли Мангер" },
    { text: "Большие деньги — не в покупке и продаже, а в ожидании.", author: "Чарли Мангер" },
    { text: "Мы выиграли тем, что старались не быть глупыми, а не тем, что старались быть гениями.", author: "Чарли Мангер" },
    { text: "Умение ждать помогает инвестору, но многим ждать невтерпёж.", author: "Чарли Мангер" },
    { text: "Беден не тот, у кого мало, а тот, кто хочет всё большего.", author: "Сенека" },
    { text: "Для мудрого богатство — слуга, для глупца — хозяин.", author: "Сенека" },
    { text: "Дело не в том, сколько ты зарабатываешь, а в том, сколько оставляешь, как эти деньги работают и скольким поколениям ты их сохранишь.", author: "Роберт Кийосаки" },
    { text: "Одни работают за деньги. Другие заставляют деньги работать на себя.", author: "Роберт Кийосаки" },
    { text: "Богатые покупают активы. Остальные покупают пассивы и называют их активами.", author: "Роберт Кийосаки" },
    { text: "Придётся выбрать боль дисциплины или боль сожаления.", author: "Джим Рон" },
    { text: "Дисциплина — мост между целью и результатом.", author: "Джим Рон" },
    { text: "Успех — несколько простых правил, которые держат каждый день.", author: "Джим Рон" },
    { text: "Школа даёт заработок, самообразование — состояние.", author: "Джим Рон" },
    { text: "Богатство не в большом имуществе, а в малых желаниях.", author: "Эпиктет" },
    { text: "Богат тот, кто может позволить себе многое оставить.", author: "Генри Дэвид Торо" },
    { text: "Кто знает меру, тому довольно.", author: "Лао-цзы" },
    { text: "Кто умирает, накопив слишком много, умирает с позором.", author: "Эндрю Карнеги" },
    { text: "Должник — раб заимодавца.", author: "Притчи 22:7" },
    { text: "Поспешное богатство тает, а собранное понемногу растёт.", author: "Притчи 13:11" },
    { text: "Замыслы прилежного ведут к достатку, а спешка — к нужде.", author: "Притчи 21:5" },
    { text: "Не ищи иголку в стоге. Купи весь стог.", author: "Джон Богл" },
    { text: "Время — друг, а порыв — враг.", author: "Джон Богл" },
    { text: "Знай, чем владеешь, и зачем оно тебе.", author: "Питер Линч" },
    { text: "Ищи богатство, а не статус: активы, которые зарабатывают, пока ты спишь.", author: "Навал Равикант" },
    { text: "Богатство — не то, что ты потратил, а то, что накопил.", author: "Томас Стэнли" },
    { text: "Трать щедро на любимое и жёстко урезай остальное.", author: "Рамит Сетхи" },
    { text: "Деньги — это то, на что мы меняем энергию своей жизни.", author: "Вики Робин" },
    { text: "Большие деньги мне приносило не размышление, а умение спокойно ждать.", author: "Джесси Ливермор" },
  ];

  const EMPTY_STORE = {
    transactions: [],
    customExpense: [],
    customIncome: [],
    startingBalance: 0,
    budgets: {},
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
      startingBalance: normalizeStarting(value.startingBalance),
      budgets: normalizeBudgets(value.budgets),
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

  function normalizeStarting(value) {
    if (typeof value !== "number" || !Number.isFinite(value)) return 0;
    return Math.round(value * 100) / 100;
  }

  function migrateCategory(name) {
    if (typeof name !== "string") return name;
    if (name.trim().toLowerCase() === "doordash") return "Подработка";
    return name;
  }

  function normalizeNameList(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (typeof item !== "string" || !item.trim()) continue;
      const name = migrateCategory(item);
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  }

  function normalizeBudgets(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [key, val] of Object.entries(raw)) {
      const name = migrateCategory(String(key).trim());
      if (!name || name.length > 30) continue;
      if (typeof val !== "number" || !Number.isFinite(val) || val <= 0) continue;
      out[name] = Math.round(val * 100) / 100;
    }
    return out;
  }

  function parseStarting(raw) {
    const cleaned = String(raw ?? "")
      .trim()
      .replace(/\s/g, "")
      .replace(/\$/g, "")
      .replace(/−/g, "-")
      .replace(",", ".");
    if (!cleaned) return 0;
    if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
    const n = Number(cleaned);
    if (!Number.isFinite(n)) return null;
    return Math.round(n * 100) / 100;
  }

  function roundMoney(n) {
    return Math.round(n * 100) / 100;
  }

  function quoteForDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    const n = QUOTES.length;
    return QUOTES[((days % n) + n) % n];
  }

  function renderQuote() {
    const quote = quoteForDate(todayISO());
    $("daily-quote").textContent = `«${quote.text}»`;
    $("daily-quote-author").textContent = `— ${quote.author}`;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function daysInMonth(ym) {
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m, 0).getDate();
  }

  function monthStats(ym) {
    let income = 0;
    let expense = 0;
    let sideIncome = 0;
    let gasCar = 0;
    const byCat = new Map();
    for (const t of store.transactions) {
      if (t.date.slice(0, 7) !== ym) continue;
      if (t.type === "income") {
        income += t.amount;
        if (t.category === "Подработка") sideIncome += t.amount;
      } else {
        expense += t.amount;
        byCat.set(t.category, (byCat.get(t.category) || 0) + t.amount);
        if (t.category === "Бензин" || t.category === "Машина") gasCar += t.amount;
      }
    }
    return { income, expense, sideIncome, gasCar, byCat, net: sideIncome - gasCar };
  }

  function allTimeTotals() {
    let income = 0;
    let expense = 0;
    for (const t of store.transactions) {
      if (t.type === "income") income += t.amount;
      else expense += t.amount;
    }
    const start = normalizeStarting(store.startingBalance);
    return { income, expense, start, balance: roundMoney(start + income - expense) };
  }

  function topCategories(stats, n) {
    return [...stats.byCat.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, n);
  }

  function shareLabel(part, whole) {
    if (!(whole > 0)) return "0%";
    const pct = Math.round((part / whole) * 100);
    if (pct === 0 && part > 0) return "меньше 1%";
    return `${pct}%`;
  }

  function changeInfo(current, previous) {
    if (previous === 0 && current === 0) return { text: "без изменений", tone: "flat" };
    if (previous === 0) return { text: "не было", tone: "flat" };
    const pct = Math.round(((current - previous) / Math.abs(previous)) * 100);
    if (pct === 0) return { text: "≈ 0%", tone: "flat" };
    return { text: `${current > previous ? "↑" : "↓"} ${Math.abs(pct)}%`, tone: current > previous ? "up" : "down" };
  }

  function deltaClass(tone, higherIsBetter) {
    if (tone === "flat") return "delta flat";
    const good = higherIsBetter ? tone === "up" : tone === "down";
    return `delta ${good ? "income" : "expense"}`;
  }

  function approxMoney(n) {
    const rounded = Math.round(n);
    const body = Math.abs(rounded).toLocaleString("en-US");
    return rounded < 0 ? `~−$${body}` : `~$${body}`;
  }

  function paceInfo(ym, expense) {
    const today = todayISO();
    const todayYm = today.slice(0, 7);
    const dim = daysInMonth(ym);
    if (ym > todayYm) return { kind: "future", dim };
    if (ym < todayYm) return { kind: "past", avg: expense / dim, total: expense, days: dim };
    const elapsed = Math.min(dim, Number(today.slice(8, 10)));
    if (!(expense > 0)) return { kind: "current-empty", elapsed, dim };
    const avg = expense / elapsed;
    return { kind: "current", avg, projected: avg * dim, elapsed, dim };
  }

  function averageMonthlyExpenses() {
    const today = todayISO();
    const todayYm = today.slice(0, 7);
    const todayDay = Number(today.slice(8, 10));
    const byMonth = new Map();
    for (const t of store.transactions) {
      if (t.type !== "expense") continue;
      const ym = t.date.slice(0, 7);
      byMonth.set(ym, (byMonth.get(ym) || 0) + t.amount);
    }
    const complete = [];
    for (const [ym, total] of byMonth) {
      if (!(total > 0)) continue;
      const dim = daysInMonth(ym);
      if (ym < todayYm || (ym === todayYm && todayDay >= dim)) complete.push(total);
    }
    if (complete.length === 0) return null;
    const avg = complete.reduce((sum, value) => sum + value, 0) / complete.length;
    return { avg, months: complete.length };
  }

  function budgetCategories() {
    const cats = categoryList("expense", store);
    const seen = new Set(cats.map((c) => c.toLowerCase()));
    const extra = Object.keys(store.budgets || {}).filter((name) => !seen.has(name.toLowerCase()));
    return [...cats, ...extra];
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
    const transactions = Array.isArray(raw.transactions)
      ? raw.transactions
          .map((tx) => {
            if (!tx || typeof tx !== "object" || typeof tx.category !== "string") return tx;
            const category = migrateCategory(tx.category);
            return category === tx.category ? tx : { ...tx, category };
          })
          .filter(isTx)
      : [];
    const customExpense = normalizeNameList(raw.customExpense);
    const customIncome = normalizeNameList(raw.customIncome);
    return {
      transactions,
      customExpense,
      customIncome,
      startingBalance: normalizeStarting(raw.startingBalance),
      budgets: normalizeBudgets(raw.budgets),
    };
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

  function exportCsv(transactions, startingBalance, budgets) {
    const header = "дата,тип,сумма,категория,заметка,id";
    const meta = [`начальный остаток,${normalizeStarting(startingBalance).toFixed(2)}`];
    const names = Object.keys(budgets || {}).sort((a, b) => a.localeCompare(b, "ru"));
    for (const name of names) {
      meta.push(["бюджет", csvEscape(name), budgets[name].toFixed(2)].join(","));
    }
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
    return `\uFEFF${[...meta, header, ...rows].join("\n")}`;
  }

  function readMetaLine(line) {
    const delim = csvDelim(line);
    const cells = splitCsvLine(line, delim);
    const label = (cells[0] || "").trim().toLowerCase();
    if (label === "начальный остаток" || label === "starting balance") {
      const value = parseStarting(cells[1] || "");
      if (value === null) return { kind: "error", error: "Не понял начальный остаток в CSV." };
      return { kind: "start", value };
    }
    if (label === "бюджет" || label === "budget") {
      const category = migrateCategory((cells[1] || "").trim());
      const value = parseAmount(cells[2] || "");
      if (!category || value === null) return { kind: "error", error: "Не понял лимит в CSV." };
      return { kind: "budget", category, value };
    }
    return null;
  }

  function importCsv(text) {
    const raw = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const lines = raw
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return { txs: [], error: "Файл пустой.", startingBalance: null, budgets: null };
    let startingBalance = null;
    const budgets = {};
    let hasBudgets = false;
    const dataLines = [];
    for (const line of lines) {
      const meta = readMetaLine(line);
      if (meta && meta.kind === "error") {
        return { txs: [], error: meta.error, startingBalance: null, budgets: null };
      }
      if (meta && meta.kind === "start") {
        startingBalance = meta.value;
        continue;
      }
      if (meta && meta.kind === "budget") {
        budgets[meta.category] = meta.value;
        hasBudgets = true;
        continue;
      }
      dataLines.push(line);
    }
    if (dataLines.length === 0) {
      if (startingBalance === null && !hasBudgets) {
        return { txs: [], error: "Файл пустой.", startingBalance: null, budgets: null };
      }
      return { txs: [], error: null, startingBalance, budgets: hasBudgets ? budgets : null };
    }
    const first = dataLines[0];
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
      return { txs: [], error: "Нужен CSV с колонками: дата, тип, сумма, категория.", startingBalance: null, budgets: null };
    }
    const start = looksHeader ? 1 : 0;
    const txs = [];
    for (let i = start; i < dataLines.length; i += 1) {
      const cells = splitCsvLine(dataLines[i], delim);
      const date = (cells[iDate] || "").trim();
      const typ = parseType(cells[iType] || "");
      const amount = parseAmount(cells[iAmount] || "");
      const category = migrateCategory((cells[iCat] || "").trim());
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
    if (txs.length === 0 && startingBalance === null && !hasBudgets) {
      return { txs: [], error: "В файле нет понятных записей.", startingBalance: null, budgets: null };
    }
    return { txs, error: null, startingBalance, budgets: hasBudgets ? budgets : null };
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

  function renderOverall() {
    const { balance, start } = allTimeTotals();
    const node = $("overall-balance");
    node.textContent = formatMoney(balance);
    node.className = "overall-value" + (balance > 0 ? " income" : balance < 0 ? " expense" : "");
    $("overall-hint").textContent =
      start !== 0
        ? `Все доходы минус все расходы, плюс начальный остаток ${formatMoney(start)}.`
        : "Все доходы минус все расходы.";
    const input = $("starting-balance");
    if (document.activeElement !== input) input.value = start === 0 ? "" : start.toFixed(2);
  }

  function saveStartingBalance() {
    const parsed = parseStarting($("starting-balance").value);
    const err = $("starting-error");
    if (parsed === null) {
      err.hidden = false;
      err.textContent = "Введите сумму, например 500 или −20. Пустое поле значит 0.";
      return;
    }
    err.hidden = true;
    err.textContent = "";
    store.startingBalance = parsed;
    commitStore();
  }

  function fillBudgetSelect() {
    const select = $("budget-category");
    const prev = select.value;
    select.replaceChildren();
    for (const cat of budgetCategories()) {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      select.append(opt);
    }
    if ([...select.options].some((opt) => opt.value === prev)) select.value = prev;
  }

  function saveBudget() {
    const cat = $("budget-category").value;
    const raw = $("budget-amount").value.trim();
    const err = $("budget-error");
    if (!cat) {
      err.hidden = false;
      err.textContent = "Выберите категорию.";
      return;
    }
    if (!raw) {
      const next = { ...store.budgets };
      delete next[cat];
      store.budgets = next;
      err.hidden = true;
      err.textContent = "";
      $("budget-amount").value = "";
      commitStore();
      return;
    }
    const parsed = parseAmount(raw);
    if (parsed === null) {
      err.hidden = false;
      err.textContent = "Укажите лимит больше нуля или оставьте поле пустым, чтобы убрать его.";
      return;
    }
    store.budgets = { ...store.budgets, [cat]: parsed };
    err.hidden = true;
    err.textContent = "";
    $("budget-amount").value = "";
    commitStore();
  }

  function removeBudget(cat) {
    const next = { ...store.budgets };
    delete next[cat];
    store.budgets = next;
    $("budget-error").hidden = true;
    $("budget-error").textContent = "";
    commitStore();
  }

  function renderBudgetList() {
    const list = $("budget-list");
    const empty = $("budget-empty");
    const stats = monthStats(month);
    const entries = Object.entries(store.budgets || {}).sort((a, b) => {
      const ra = (stats.byCat.get(a[0]) || 0) / a[1];
      const rb = (stats.byCat.get(b[0]) || 0) / b[1];
      return rb - ra;
    });
    list.replaceChildren();
    empty.hidden = entries.length > 0;
    for (const [name, limit] of entries) {
      const spent = stats.byCat.get(name) || 0;
      const ratio = limit > 0 ? spent / limit : 0;
      const pct = Math.round(ratio * 100);
      const item = el("div", "budget-item");
      const row = el("div", "stat-row");
      row.append(el("span", "stat-name", name));
      const amt = el("span", "stat-amt", `${formatMoney(spent)} из ${formatMoney(limit)}`);
      if (ratio >= 1) amt.classList.add("expense");
      else if (ratio >= 0.8) amt.classList.add("warn-text");
      row.append(amt);
      const track = el("div", "track");
      track.setAttribute("aria-hidden", "true");
      const fill = el("div", "fill");
      fill.style.width = `${Math.max(0, Math.min(ratio, 1)) * 100}%`;
      if (ratio >= 1) fill.classList.add("over");
      else if (ratio >= 0.8) fill.classList.add("warn");
      track.append(fill);
      let note = `${pct}%`;
      if (spent > limit) note = `${pct}% · превышение`;
      else if (ratio >= 1) note = "100% · лимит исчерпан";
      else if (ratio >= 0.8) note = `${pct}% · близко к лимиту`;
      const actions = el("div", "row");
      const remove = el("button", "btn", "Убрать");
      remove.type = "button";
      remove.addEventListener("click", () => removeBudget(name));
      actions.append(remove);
      item.append(row, track, el("p", "hint", note), actions);
      list.append(item);
    }
  }

  function worstBudgetInsight(stats) {
    let worst = null;
    for (const [name, limit] of Object.entries(store.budgets || {})) {
      if (!(limit > 0)) continue;
      const spent = stats.byCat.get(name) || 0;
      const ratio = spent / limit;
      if (ratio < 0.8) continue;
      if (!worst || ratio > worst.ratio) worst = { name, limit, spent, ratio };
    }
    if (!worst) return null;
    if (worst.spent > worst.limit) {
      return `Лимит «${worst.name}» превышен: ${formatMoney(worst.spent)} из ${formatMoney(worst.limit)}.`;
    }
    if (worst.ratio >= 1) return `Лимит «${worst.name}» исчерпан: ${formatMoney(worst.spent)} из ${formatMoney(worst.limit)}.`;
    return `Лимит «${worst.name}» на исходе: потрачено ${Math.round(worst.ratio * 100)}%.`;
  }

  function topCategoryInsight(cur, prev) {
    const top = topCategories(cur, 1)[0];
    if (!top) return null;
    const share = shareLabel(top.value, cur.expense);
    const before = prev.byCat.get(top.label) || 0;
    if (before > 0) {
      const pct = Math.round(((top.value - before) / before) * 100);
      if (pct === 0) return `${top.label} — ${share} расходов — почти как в прошлом месяце.`;
      if (pct > 0) return `${top.label} — ${share} расходов — на ${pct}% больше, чем в прошлом месяце.`;
      return `${top.label} — ${share} расходов — на ${Math.abs(pct)}% меньше, чем в прошлом месяце.`;
    }
    if (prev.expense > 0) return `${top.label} — ${share} расходов. В прошлом месяце таких трат не было.`;
    return `${top.label} — ${share} расходов в этом месяце.`;
  }

  function paceInsight(stats) {
    const pace = paceInfo(month, stats.expense);
    if (pace.kind !== "current" || pace.elapsed >= pace.dim) return null;
    return `При таком темпе за месяц потратишь ${approxMoney(pace.projected)}.`;
  }

  function savingsInsight(stats) {
    if (!(stats.income > 0)) return null;
    const saved = stats.income - stats.expense;
    if (saved < 0) return "Расходы выше доходов — сбережений в этом месяце нет.";
    const pct = Math.round((saved / stats.income) * 100);
    if (pct >= 10) return `Норма сбережений ${pct}% — цель 10% достигнута.`;
    return `Норма сбережений ${pct}% — это ниже цели 10%.`;
  }

  function sideIncomeInsight(cur, prev) {
    const activity = cur.sideIncome || cur.gasCar || prev.sideIncome || prev.gasCar;
    if (!activity) return null;
    if (prev.net === 0) return `Чистый доход с подработки ${formatMoney(cur.net)}. В прошлом месяце его не было.`;
    const pct = Math.round(((cur.net - prev.net) / Math.abs(prev.net)) * 100);
    if (pct === 0) return `Чистый доход с подработки ${formatMoney(cur.net)} — почти как в прошлом месяце.`;
    if (pct > 0) return `Чистый доход с подработки ${formatMoney(cur.net)} — на ${pct}% больше, чем в прошлом месяце.`;
    return `Чистый доход с подработки ${formatMoney(cur.net)} — на ${Math.abs(pct)}% меньше, чем в прошлом месяце.`;
  }

  function expenseInsight(cur, prev) {
    if (!(cur.expense > 0) || !(prev.expense > 0)) return null;
    const pct = Math.round(((cur.expense - prev.expense) / prev.expense) * 100);
    if (pct > 0) return `Расходы на ${pct}% выше, чем в прошлом месяце.`;
    if (pct < 0) return `Расходы на ${Math.abs(pct)}% ниже, чем в прошлом месяце.`;
    return null;
  }

  function cushionInsight() {
    const fund = averageMonthlyExpenses();
    if (!fund) return null;
    const target = roundMoney(fund.avg * 3);
    if (!(target > 0)) return null;
    const { balance } = allTimeTotals();
    if (balance >= target) return "Подушка собрана: общий баланс покрывает три месяца расходов.";
    if (balance <= 0) return "Общий баланс пока не начинает подушку на три месяца расходов.";
    return `Подушка — ${Math.round((balance / target) * 100)}% от цели в три месяца расходов.`;
  }

  function buildInsights(cur, prev) {
    const out = [
      worstBudgetInsight(cur),
      topCategoryInsight(cur, prev),
      paceInsight(cur),
      savingsInsight(cur),
      sideIncomeInsight(cur, prev),
      expenseInsight(cur, prev),
      cushionInsight(),
    ].filter(Boolean);
    if (out.length === 0) {
      if (cur.income === 0 && cur.expense === 0) {
        return ["В этом месяце записей нет. Короткий разбор появится вместе с первой суммой."];
      }
      return ["Записей пока мало для короткого вывода."];
    }
    return out.slice(0, 4);
  }

  function renderTop(cur) {
    const box = el("div", "analysis-block");
    box.append(el("h3", "subhead", "Крупные расходы"));
    const top = topCategories(cur, 3);
    if (top.length === 0) {
      box.append(el("p", "hint", "В этом месяце расходов нет."));
      return box;
    }
    for (const item of top) {
      const row = el("div", "stat-row");
      row.append(el("span", "stat-name", item.label));
      row.append(el("span", "stat-amt", `${shareLabel(item.value, cur.expense)} · ${formatMoney(item.value)}`));
      box.append(row);
    }
    return box;
  }

  function renderCompare(cur, prev) {
    const box = el("div", "analysis-block");
    box.append(el("h3", "subhead", "К прошлому месяцу"));
    const names = [...new Set([...cur.byCat.keys(), ...prev.byCat.keys()])].sort((a, b) => {
      const diff = (cur.byCat.get(b) || 0) - (cur.byCat.get(a) || 0);
      if (diff !== 0) return diff;
      return (prev.byCat.get(b) || 0) - (prev.byCat.get(a) || 0);
    });
    if (cur.expense === 0 && prev.expense === 0 && names.length === 0) {
      box.append(el("p", "hint", "Сравнивать пока нечего."));
      return box;
    }
    const total = changeInfo(cur.expense, prev.expense);
    const totalRow = el("div", "stat-row");
    totalRow.append(el("span", "stat-name", "Все расходы"));
    totalRow.append(el("span", "stat-amt", formatMoney(cur.expense)));
    totalRow.append(el("span", deltaClass(total.tone, false), total.text));
    box.append(totalRow);
    for (const name of names) {
      const current = cur.byCat.get(name) || 0;
      const before = prev.byCat.get(name) || 0;
      const delta = changeInfo(current, before);
      const row = el("div", "stat-row");
      row.append(el("span", "stat-name", name));
      row.append(el("span", "stat-amt", formatMoney(current)));
      row.append(el("span", deltaClass(delta.tone, false), delta.text));
      box.append(row);
    }
    return box;
  }

  function renderPace(cur) {
    const box = el("div", "analysis-block");
    box.append(el("h3", "subhead", "Темп"));
    const pace = paceInfo(month, cur.expense);
    if (pace.kind === "future") {
      box.append(el("p", "hint", "Прогноз по темпу считаю только для текущего месяца."));
      return box;
    }
    if (pace.kind === "current-empty") {
      box.append(el("p", "hint", "Расходов пока нет — прогноз появится после первой траты."));
      return box;
    }
    const metrics = el("div", "totals");
    const avg = el("div", "metric");
    avg.append(el("div", "metric-value", formatMoney(pace.avg)));
    avg.append(el("div", "metric-label", "В среднем в день"));
    metrics.append(avg);
    if (pace.kind === "current") {
      const forecast = el("div", "metric");
      forecast.append(el("div", "metric-value", formatMoney(pace.projected)));
      forecast.append(el("div", "metric-label", "Прогноз на месяц"));
      metrics.append(forecast);
      box.append(metrics, el("p", "hint", `За ${pace.elapsed} из ${pace.dim} дней.`));
      return box;
    }
    box.append(metrics, el("p", "hint", "Месяц уже прошёл — это фактический средний день."));
    return box;
  }

  function renderSavings(cur) {
    const box = el("div", "analysis-block");
    box.append(el("h3", "subhead", "Сбережения"));
    if (!(cur.income > 0)) {
      box.append(el("p", "hint", "Нет доходов в этом месяце — норму сбережений не посчитать."));
      return box;
    }
    const saved = cur.income - cur.expense;
    const pct = (saved / cur.income) * 100;
    const value = el("div", "metric-value", `${Math.round(pct)}%`);
    if (saved < 0) value.classList.add("expense");
    else if (pct >= 10) value.classList.add("income");
    const track = el("div", "track");
    track.setAttribute("aria-hidden", "true");
    const fill = el("div", "fill");
    fill.style.width = `${Math.max(0, Math.min(pct, 100))}%`;
    if (saved < 0) fill.classList.add("bad");
    else if (pct >= 10) fill.classList.add("good");
    track.append(fill, el("div", "goal-mark"));
    const label =
      saved < 0 ? "Расходы выше доходов. Черта на полосе — цель 10%." : "Доля дохода, которая осталась. Черта на полосе — цель 10%.";
    box.append(value, track, el("p", "hint", label));
    return box;
  }

  function renderSideIncome(cur, prev) {
    const box = el("div", "analysis-block");
    box.append(el("h3", "subhead", "Чистый доход с подработки"));
    const activity = cur.sideIncome || cur.gasCar || prev.sideIncome || prev.gasCar;
    if (!activity) {
      box.append(el("p", "hint", "Нет записей о подработке, бензине и машине."));
      return box;
    }
    const delta = changeInfo(cur.net, prev.net);
    const row = el("div", "stat-row");
    row.append(el("span", "stat-name", "Сейчас"));
    const amt = el("span", "stat-amt", formatMoney(cur.net));
    if (cur.net > 0) amt.classList.add("income");
    else if (cur.net < 0) amt.classList.add("expense");
    row.append(amt, el("span", deltaClass(delta.tone, true), delta.text));
    box.append(row, el("p", "hint", "Подработка − Бензин − Машина."));
    return box;
  }

  function renderCushion() {
    const box = el("div", "analysis-block");
    box.append(el("h3", "subhead", "Подушка"));
    const fund = averageMonthlyExpenses();
    if (!fund) {
      box.append(el("p", "hint", "Нужен хотя бы один полный прошлый месяц с расходами."));
      return box;
    }
    const target = roundMoney(fund.avg * 3);
    const { balance } = allTimeTotals();
    const ratio = target > 0 ? balance / target : 0;
    const track = el("div", "track");
    track.setAttribute("aria-hidden", "true");
    const fill = el("div", "fill");
    fill.style.width = `${Math.max(0, Math.min(ratio, 1)) * 100}%`;
    if (balance >= target && target > 0) fill.classList.add("good");
    track.append(fill);
    const monthWord = fund.months === 1 ? "полному месяцу" : "полным месяцам";
    const note =
      balance >= target
        ? `Цель достигнута: ${formatMoney(balance)} при трёх месяцах расходов (${formatMoney(target)}).`
        : `${formatMoney(Math.max(balance, 0))} из ${formatMoney(target)}. Среднее по ${fund.months} ${monthWord}: ${formatMoney(fund.avg)}.`;
    box.append(track, el("p", "hint", note));
    return box;
  }

  function renderAnalysis() {
    $("analysis-month").textContent = monthLabel(month);
    const insights = $("analysis-insights");
    const stats = $("analysis-stats");
    insights.replaceChildren();
    fillBudgetSelect();
    renderBudgetList();
    if (store.transactions.length === 0) {
      insights.append(el("p", "insight", "Пока нет записей. Добавьте доход или расход — здесь появится короткий разбор."));
      stats.replaceChildren();
      return;
    }
    const cur = monthStats(month);
    const prev = monthStats(shiftMonth(month, -1));
    for (const line of buildInsights(cur, prev)) insights.append(el("p", "insight", line));
    stats.replaceChildren(
      renderTop(cur),
      renderCompare(cur, prev),
      renderPace(cur),
      renderSavings(cur),
      renderSideIncome(cur, prev),
      renderCushion()
    );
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
    renderOverall();
    renderAnalysis();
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

    const stats = monthStats(month);
    const { income, expense, byCat } = stats;
    const balance = income - expense;
    const netDd = stats.net;

    setText($("income-total"), formatMoney(income));
    setText($("expense-total"), formatMoney(expense));
    setText($("balance-total"), formatMoney(balance));
    setText($("side-income-total"), formatMoney(netDd));
    $("balance-total").className = "metric-value " + (balance >= 0 ? "income" : "expense");
    $("side-income-total").className = "metric-value " + (netDd >= 0 ? "income" : "expense");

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
    fillBudgetSelect();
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
    const text = exportCsv(store.transactions, store.startingBalance, store.budgets);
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
    const startingBalance =
      result.startingBalance === null || result.startingBalance === undefined
        ? store.startingBalance
        : result.startingBalance;
    const budgets = result.budgets ? { ...store.budgets, ...result.budgets } : { ...store.budgets };
    store = {
      transactions: [...byId.values()],
      customExpense: nextCustomExpense,
      customIncome: nextCustomIncome,
      startingBalance,
      budgets,
    };
    const bits = [];
    if (added > 0) bits.push(`Добавлено записей: ${added}.`);
    else if (result.txs.length > 0) bits.push("Новых записей нет — эти данные уже есть.");
    if (result.startingBalance !== null && result.startingBalance !== undefined) bits.push("Начальный остаток обновлён.");
    if (result.budgets) bits.push("Лимиты обновлены.");
    note.textContent = bits.join(" ") || "Файл прочитан.";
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
    $("starting-save").addEventListener("click", saveStartingBalance);
    $("budget-save").addEventListener("click", saveBudget);
    $("starting-balance").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        saveStartingBalance();
      }
    });
    $("budget-amount").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        saveBudget();
      }
    });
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
    renderQuote();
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
