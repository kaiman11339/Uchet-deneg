(() => {
  "use strict";

  const HISTORY_KEY = "perevodchik-history";
  const DB_NAME = "perevodchik";
  const DB_STORE = "kv";
  const MODEL_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
  const MODELS = {
    base: "onnx-community/whisper-base",
    small: "onnx-community/whisper-small",
  };
  const FAIL = "Не удалось перевести. Проверьте интернет и попробуйте ещё раз.";

  const $ = (id) => document.getElementById(id);

  let db = null;
  let persistMode = "memory";
  /** @type {Array<{id:string,dir:string,source:string,target:string,error?:boolean,at:number}>} */
  let history = [];
  let lastEnglish = "";
  let listening = null;
  let activeRec = null;
  let restarts = 0;
  let clearArmed = false;
  let typing = false;
  let fileBusy = false;
  let pipe = null;
  let pipeKey = "";
  /** @type {Array<{start:number|null,end:number|null,source:string,target:string,sourceLang:string,error?:boolean}>} */
  let segments = [];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function setNote(id, message) {
    const node = $(id);
    if (!message) {
      node.hidden = true;
      node.textContent = "";
      return;
    }
    node.hidden = false;
    node.textContent = message;
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("no idb"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const next = req.result;
        if (!next.objectStoreNames.contains(DB_STORE)) next.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb"));
    });
  }

  function idbGet(key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbSet(key, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      const req = tx.objectStore(DB_STORE).put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async function loadHistory() {
    try {
      db = await openDb();
      persistMode = "idb";
      const saved = await idbGet("history");
      return Array.isArray(saved) ? saved : [];
    } catch {
      db = null;
    }
    try {
      persistMode = "local";
      const raw = localStorage.getItem(HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      persistMode = "memory";
      return [];
    }
  }

  async function saveHistory() {
    const copy = history.slice(-200);
    history = copy;
    try {
      if (persistMode === "idb" && db) {
        await idbSet("history", copy);
        return;
      }
      if (persistMode === "local") localStorage.setItem(HISTORY_KEY, JSON.stringify(copy));
    } catch {
      /* the transcript stays on screen for this visit */
    }
  }

  function newId() {
    return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function englishOf(entry) {
    if (entry.error) return "";
    return entry.dir === "en-ru" ? entry.source : entry.target;
  }

  function labelOf(entry) {
    if (entry.dir === "en-ru") return "Они говорят";
    if (entry.dir === "ru-en") return "Я говорю";
    return "Написано";
  }

  function transcriptText() {
    if (history.length === 0) return "";
    return history
      .map((entry) => {
        const original = entry.source || "";
        const translated = entry.error ? FAIL : entry.target || "";
        return `${labelOf(entry)}\n${original}\n${translated}`;
      })
      .join("\n\n");
  }

  function renderHistory(scroll) {
    const box = $("chat");
    box.replaceChildren();
    if (history.length === 0) {
      box.append(el("p", "hint", "Фразы появятся здесь."));
      return;
    }
    for (const entry of history) {
      const card = el("article", "bubble");
      card.append(el("div", "who", labelOf(entry)));
      card.append(el("p", "src", entry.source));
      card.append(el("p", "dst", entry.error ? FAIL : entry.target));
      const english = englishOf(entry);
      if (english) {
        const replay = el("button", "btn replay", "Ещё раз");
        replay.type = "button";
        replay.addEventListener("click", () => speakEnglish(english));
        card.append(replay);
      }
      box.append(card);
    }
    if (scroll) {
      const last = box.lastElementChild;
      if (last) last.scrollIntoView({ block: "nearest" });
    }
  }

  async function addEntry(partial) {
    const entry = {
      id: newId(),
      dir: partial.dir,
      source: partial.source,
      target: partial.target || "",
      error: Boolean(partial.error),
      at: Date.now(),
    };
    history.push(entry);
    const english = englishOf(entry);
    if (english) lastEnglish = english;
    await saveHistory();
    renderHistory(true);
    return entry;
  }

  function chunksOf(text, max) {
    const parts = [];
    let rest = text.trim();
    while (rest.length > max) {
      let cut = rest.lastIndexOf(" ", max);
      if (cut < max * 0.5) cut = max;
      parts.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) parts.push(rest);
    return parts;
  }

  async function fetchJson(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(String(res.status));
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function googleUrl(text, sl, tl) {
    const url = new URL("https://translate.googleapis.com/translate_a/single");
    url.searchParams.set("client", "gtx");
    url.searchParams.set("sl", sl);
    url.searchParams.set("tl", tl);
    url.searchParams.set("dt", "t");
    url.searchParams.set("q", text);
    return url;
  }

  function memoryUrl(text, sl, tl) {
    const url = new URL("https://api.mymemory.translated.net/get");
    url.searchParams.set("q", text);
    url.searchParams.set("langpair", `${sl}|${tl}`);
    return url;
  }

  async function translateChunk(text, sl, tl) {
    try {
      const data = await fetchJson(googleUrl(text, sl, tl), 8000);
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const out = data[0].map((part) => (Array.isArray(part) ? part[0] || "" : "")).join("").trim();
        if (out) return out;
      }
      throw new Error("empty");
    } catch {
      const data = await fetchJson(memoryUrl(text, sl, tl), 12000);
      const out = data && data.responseData ? String(data.responseData.translatedText || "").trim() : "";
      if (!out || data.responseStatus !== 200 || /MYMEMORY WARNING/i.test(out)) {
        throw new Error("translate");
      }
      return out;
    }
  }

  async function translate(text, sl, tl) {
    const parts = chunksOf(text, 400);
    const out = [];
    for (const part of parts) out.push(await translateChunk(part, sl, tl));
    return out.join(" ");
  }

  function speakEnglish(text) {
    if (!text || !("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 0.95;
    const voices = speechSynthesis.getVoices();
    const voice =
      voices.find((item) => item.lang === "en-US") ||
      voices.find((item) => item.lang.toLowerCase().startsWith("en"));
    if (voice) utter.voice = voice;
    speechSynthesis.cancel();
    speechSynthesis.speak(utter);
  }

  function showInterim(text) {
    $("interim").hidden = false;
    $("interim-text").textContent = text;
    $("interim").scrollIntoView({ block: "nearest" });
  }

  function hideInterim() {
    $("interim").hidden = true;
    $("interim-text").textContent = "";
  }

  function setListening(dir) {
    listening = dir;
    $("hear-en").classList.toggle("on", dir === "en");
    $("hear-ru").classList.toggle("on", dir === "ru");
    $("hear-en").setAttribute("aria-pressed", String(dir === "en"));
    $("hear-ru").setAttribute("aria-pressed", String(dir === "ru"));
    if (dir === "en") $("mic-status").textContent = "Слушаю английский…";
    else if (dir === "ru") $("mic-status").textContent = "Слушаю русский…";
    else $("mic-status").textContent = "Нажмите кнопку и говорите.";
  }

  function stopRec() {
    const rec = activeRec;
    activeRec = null;
    setListening(null);
    hideInterim();
    if (!rec) return;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      /* already stopped */
    }
  }

  function speechCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function startRec(dir) {
    const Ctor = speechCtor();
    if (!Ctor) return;
    stopRec();
    restarts = 0;
    const rec = new Ctor();
    rec.lang = dir === "en" ? "en-US" : "ru-RU";
    rec.interimResults = true;
    rec.continuous = true;
    activeRec = rec;
    setListening(dir);
    rec.onresult = (event) => {
      restarts = 0;
      let interim = "";
      let finalText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0].transcript || "";
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      if (interim.trim()) showInterim(interim.trim());
      const phrase = finalText.trim();
      if (phrase) {
        hideInterim();
        handlePhrase(dir, phrase);
      }
    };
    rec.onerror = (event) => {
      const code = event.error || "";
      if (code === "aborted" || code === "no-speech") return;
      if (code === "not-allowed" || code === "service-not-allowed") {
        stopRec();
        $("mic-status").textContent = "Нет доступа к микрофону. Разрешите его в настройках Safari.";
        return;
      }
      $("mic-status").textContent = "Микрофон остановился. Нажмите кнопку ещё раз.";
    };
    rec.onend = () => {
      if (activeRec !== rec || !listening) return;
      restarts += 1;
      if (restarts > 8) {
        stopRec();
        $("mic-status").textContent = "Микрофон остановился. Нажмите кнопку ещё раз.";
        return;
      }
      window.setTimeout(() => {
        if (activeRec !== rec || !listening) return;
        try {
          rec.start();
        } catch {
          /* a new tap will start it again */
        }
      }, 250);
    };
    try {
      rec.start();
    } catch {
      stopRec();
      $("mic-status").textContent = "Не удалось включить микрофон.";
    }
  }

  function toggleRec(dir) {
    if (!speechCtor()) return;
    if (listening === dir) stopRec();
    else startRec(dir);
  }

  async function handlePhrase(dir, text) {
    const sl = dir === "en" ? "en" : "ru";
    const tl = dir === "en" ? "ru" : "en";
    const same = history[history.length - 1];
    if (same && same.source === text && Date.now() - same.at < 2500) return;
    $("mic-status").textContent = dir === "en" ? "Слушаю английский… перевожу." : "Слушаю русский… перевожу.";
    try {
      const target = await translate(text, sl, tl);
      await addEntry({ dir: dir === "en" ? "en-ru" : "ru-en", source: text, target });
      if (dir === "ru") speakEnglish(target);
    } catch {
      await addEntry({ dir: dir === "en" ? "en-ru" : "ru-en", source: text, target: "", error: true });
    }
    if (listening === dir) {
      $("mic-status").textContent = dir === "en" ? "Слушаю английский…" : "Слушаю русский…";
    }
  }

  async function onType() {
    if (typing) return;
    const text = $("type-ru").value.trim();
    if (!text) {
      setNote("live-note", "Напишите фразу по-русски.");
      return;
    }
    typing = true;
    $("type-go").disabled = true;
    setNote("live-note", "Перевожу…");
    try {
      const english = await translate(text, "ru", "en");
      await addEntry({ dir: "type", source: text, target: english });
      $("type-ru").value = "";
      setNote("live-note", "");
      speakEnglish(english);
    } catch {
      await addEntry({ dir: "type", source: text, target: "", error: true });
      setNote("live-note", FAIL);
    } finally {
      typing = false;
      $("type-go").disabled = false;
    }
  }

  function showBig() {
    if (!lastEnglish) {
      setNote("live-note", "Пока нет английской фразы.");
      return;
    }
    $("big-text").textContent = lastEnglish;
    $("big").hidden = false;
  }

  async function copyText(text, noteId) {
    if (!text) {
      setNote(noteId, "Пока нечего копировать.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setNote(noteId, "Скопировано.");
    } catch {
      setNote(noteId, "Не получилось скопировать.");
    }
  }

  async function shareText(text, noteId) {
    if (!text) {
      setNote(noteId, "Пока нечего отправить.");
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: "Переводчик", text });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    await copyText(text, noteId);
  }

  function armClear() {
    if (!clearArmed) {
      clearArmed = true;
      $("clear-live").textContent = "Точно очистить?";
      window.setTimeout(() => {
        clearArmed = false;
        $("clear-live").textContent = "Очистить";
      }, 2500);
      return;
    }
    clearArmed = false;
    $("clear-live").textContent = "Очистить";
    history = [];
    lastEnglish = "";
    saveHistory();
    renderHistory(false);
    setNote("live-note", "История очищена.");
  }

  function setMode(mode) {
    const live = mode === "live";
    $("live-panel").hidden = !live;
    $("file-panel").hidden = live;
    $("mode-live").classList.toggle("on", live);
    $("mode-file").classList.toggle("on", !live);
    $("mode-live").setAttribute("aria-pressed", String(live));
    $("mode-file").setAttribute("aria-pressed", String(!live));
    if (!live) stopRec();
  }

  function fmtTime(sec) {
    if (sec == null || !Number.isFinite(sec)) return "…";
    const whole = Math.max(0, Math.floor(sec));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }

  function detectLang(text) {
    const cyr = (text.match(/[А-Яа-яЁё]/g) || []).length;
    const lat = (text.match(/[A-Za-z]/g) || []).length;
    if (cyr === 0 && lat === 0) return "en";
    return cyr >= lat ? "ru" : "en";
  }

  function fileTranscript() {
    return segments
      .map((seg) => {
        const when = `${fmtTime(seg.start)}–${fmtTime(seg.end)}`;
        const from = seg.sourceLang === "ru" ? "RU" : "EN";
        const to = seg.sourceLang === "ru" ? "EN" : "RU";
        const translated = seg.error ? FAIL : seg.target;
        return `[${when}]\n${from}: ${seg.source}\n${to}: ${translated}`;
      })
      .join("\n\n");
  }

  function renderSegments() {
    const box = $("file-out");
    box.replaceChildren();
    $("file-actions").hidden = segments.length === 0;
    for (const seg of segments) {
      const card = el("article", "bubble file-card");
      card.append(el("time", "", `${fmtTime(seg.start)}–${fmtTime(seg.end)}`));
      card.append(el("p", "src", seg.source));
      card.append(el("p", "dst", seg.error ? FAIL : seg.target));
      box.append(card);
    }
  }

  function setFileError(message) {
    const node = $("file-error");
    if (!message) {
      node.hidden = true;
      node.textContent = "";
      return;
    }
    node.hidden = false;
    node.textContent = message;
  }

  function showProgress(message, ratio) {
    $("file-progress").hidden = false;
    $("file-status").textContent = message;
    const fill = $("file-fill");
    fill.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
  }

  async function decodeTo16k(file) {
    const bytes = await file.arrayBuffer();
    const ctx = new AudioContext();
    let audio;
    try {
      audio = await ctx.decodeAudioData(bytes.slice(0));
    } finally {
      if (ctx.close) ctx.close();
    }
    const frames = Math.max(1, Math.ceil(audio.duration * 16000));
    const offline = new OfflineAudioContext(1, frames, 16000);
    const mono = offline.createBuffer(1, audio.length, audio.sampleRate);
    const channel = mono.getChannelData(0);
    const count = audio.numberOfChannels || 1;
    for (let i = 0; i < count; i += 1) {
      const data = audio.getChannelData(i);
      for (let j = 0; j < data.length; j += 1) channel[j] += data[j] / count;
    }
    const source = offline.createBufferSource();
    source.buffer = mono;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0);
  }

  async function loadPipe(size, onProgress) {
    if (pipe && pipeKey === size) return pipe;
    pipe = null;
    pipeKey = "";
    const mod = await import(MODEL_URL);
    mod.env.allowLocalModels = false;
    mod.env.useBrowserCache = true;
    const load = (device, dtype) =>
      mod.pipeline("automatic-speech-recognition", MODELS[size], {
        device,
        dtype,
        progress_callback: onProgress,
      });
    const wantGpu = typeof navigator.gpu !== "undefined";
    try {
      pipe = await load(wantGpu ? "webgpu" : "wasm", wantGpu ? "fp32" : "q8");
    } catch (err) {
      if (!wantGpu) {
        pipe = await load("wasm", "fp32");
      } else {
        try {
          pipe = await load("wasm", "q8");
        } catch {
          pipe = await load("wasm", "fp32");
        }
      }
      if (!pipe) throw err;
    }
    pipeKey = size;
    return pipe;
  }

  async function runFile() {
    if (fileBusy) return;
    const file = $("file-input").files && $("file-input").files[0];
    if (!file) {
      setFileError("Сначала выберите аудио или видео.");
      return;
    }
    fileBusy = true;
    $("run-file").disabled = true;
    setFileError("");
    segments = [];
    renderSegments();
    let stage = "decode";
    try {
      showProgress("Открываю запись…", 0.02);
      const audio = await decodeTo16k(file);
      stage = "model";
      const size = $("model-size").value === "small" ? "small" : "base";
      showProgress(
        size === "small"
          ? "Загружаю точную модель. Это может занять несколько минут."
          : "Загружаю модель. Первый раз это дольше, потом она уже на телефоне.",
        0.05
      );
      const transcriber = await loadPipe(size, (info) => {
        const ratio = typeof info.progress === "number" ? info.progress / 100 : 0.1;
        const fileName = info.file ? String(info.file).split("/").pop() : "";
        const status = info.status === "ready" || info.status === "done" ? "Модель почти готова" : "Скачиваю модель";
        showProgress(fileName ? `${status}: ${fileName}` : status, 0.05 + ratio * 0.7);
      });
      showProgress("Распознаю речь на этом телефоне…", 0.8);
      const picked = $("file-lang").value;
      const options = {
        return_timestamps: true,
        chunk_length_s: 30,
        stride_length_s: 5,
        task: "transcribe",
      };
      if (picked === "english" || picked === "russian") options.language = picked;
      const result = await transcriber(audio, options);
      const rawChunks =
        result && Array.isArray(result.chunks) && result.chunks.length
          ? result.chunks
          : [{ text: result && result.text ? result.text : "", timestamp: [0, null] }];
      const pieces = rawChunks
        .map((chunk) => ({
          text: String(chunk.text || "").trim(),
          start: chunk.timestamp ? chunk.timestamp[0] : 0,
          end: chunk.timestamp ? chunk.timestamp[1] : null,
        }))
        .filter((chunk) => chunk.text);
      if (pieces.length === 0) {
        setFileError("В записи не слышно речи.");
        showProgress("", 0);
        $("file-progress").hidden = true;
        return;
      }
      const forced = picked === "english" ? "en" : picked === "russian" ? "ru" : "";
      for (let i = 0; i < pieces.length; i += 1) {
        const piece = pieces[i];
        showProgress(`Перевожу фрагмент ${i + 1} из ${pieces.length}`, 0.8 + (0.2 * (i + 1)) / pieces.length);
        const sourceLang = forced || detectLang(piece.text);
        const targetLang = sourceLang === "ru" ? "en" : "ru";
        try {
          const target = await translate(piece.text, sourceLang, targetLang);
          segments.push({
            start: piece.start,
            end: piece.end,
            source: piece.text,
            target,
            sourceLang,
          });
        } catch {
          segments.push({
            start: piece.start,
            end: piece.end,
            source: piece.text,
            target: "",
            sourceLang,
            error: true,
          });
        }
        renderSegments();
      }
      $("file-progress").hidden = true;
    } catch {
      setFileError(
        stage === "decode"
          ? "Не получилось открыть файл. Сохраните запись как m4a, mp3 или wav."
          : "Не получилось распознать запись. Проверьте интернет: модель скачивается в первый раз."
      );
      $("file-progress").hidden = true;
    } finally {
      fileBusy = false;
      $("run-file").disabled = false;
    }
  }

  function downloadTxt() {
    const text = fileTranscript();
    if (!text) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "perevod.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function bind() {
    $("mode-live").addEventListener("click", () => setMode("live"));
    $("mode-file").addEventListener("click", () => setMode("file"));
    $("hear-en").addEventListener("click", () => toggleRec("en"));
    $("hear-ru").addEventListener("click", () => toggleRec("ru"));
    $("type-go").addEventListener("click", onType);
    $("type-ru").addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onType();
      }
    });
    $("show-big").addEventListener("click", showBig);
    $("big-close").addEventListener("click", () => {
      $("big").hidden = true;
    });
    $("big-speak").addEventListener("click", () => speakEnglish(lastEnglish));
    $("copy-live").addEventListener("click", () => copyText(transcriptText(), "live-note"));
    $("share-live").addEventListener("click", () => shareText(transcriptText(), "live-note"));
    $("clear-live").addEventListener("click", armClear);
    $("pick-file").addEventListener("click", () => $("file-input").click());
    $("file-input").addEventListener("change", () => {
      const file = $("file-input").files && $("file-input").files[0];
      $("file-name").hidden = !file;
      $("file-name").textContent = file ? file.name : "";
      setFileError("");
    });
    $("run-file").addEventListener("click", runFile);
    $("copy-file").addEventListener("click", () => copyText(fileTranscript(), "file-note"));
    $("share-file").addEventListener("click", () => shareText(fileTranscript(), "file-note"));
    $("download-file").addEventListener("click", downloadTxt);
    if ("speechSynthesis" in window) {
      speechSynthesis.getVoices();
      speechSynthesis.addEventListener("voiceschanged", () => speechSynthesis.getVoices());
    }
  }

  async function init() {
    bind();
    const supported = Boolean(speechCtor());
    $("sr-hint").hidden = supported;
    $("hear-en").disabled = !supported;
    $("hear-ru").disabled = !supported;
    if (!supported) $("mic-status").textContent = "Микрофон недоступен в этом браузере.";
    history = await loadHistory();
    const last = [...history].reverse().find((entry) => englishOf(entry));
    if (last) lastEnglish = englishOf(last);
    renderHistory(false);
    if ("serviceWorker" in navigator) {
      try {
        const path = window.location.pathname;
        const dir = path.endsWith("/")
          ? path
          : path.endsWith("/index.html")
            ? path.slice(0, -"index.html".length)
            : `${path}/`;
        const scope = `${window.location.origin}${dir}`;
        await navigator.serviceWorker.register(`${dir}sw.js`, { scope });
      } catch {
        /* install still works as a normal page */
      }
    }
  }

  init();
})();
