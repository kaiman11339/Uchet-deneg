(() => {
  "use strict";

  const Knigi = (window.Knigi = window.Knigi || {});

  const LANGS = [
    ["ru", "Русский"],
    ["en", "Английский"],
    ["uk", "Украинский"],
    ["de", "Немецкий"],
    ["fr", "Французский"],
    ["es", "Испанский"],
    ["it", "Итальянский"],
    ["pt", "Португальский"],
    ["pl", "Польский"],
    ["nl", "Нидерландский"],
    ["sv", "Шведский"],
    ["cs", "Чешский"],
    ["tr", "Турецкий"],
    ["ro", "Румынский"],
    ["fi", "Финский"],
    ["el", "Греческий"],
    ["hu", "Венгерский"],
    ["zh", "Китайский"],
    ["ja", "Японский"],
    ["ko", "Корейский"],
    ["ar", "Арабский"],
    ["he", "Иврит"],
  ];

  const LANG_EN = {
    ru: "Russian",
    en: "English",
    uk: "Ukrainian",
    de: "German",
    fr: "French",
    es: "Spanish",
    it: "Italian",
    pt: "Portuguese",
    pl: "Polish",
    nl: "Dutch",
    sv: "Swedish",
    cs: "Czech",
    tr: "Turkish",
    ro: "Romanian",
    fi: "Finnish",
    el: "Greek",
    hu: "Hungarian",
    zh: "Chinese",
    ja: "Japanese",
    ko: "Korean",
    ar: "Arabic",
    he: "Hebrew",
  };

  const ISO3 = {
    ru: "rus",
    en: "eng",
    uk: "ukr",
    de: "ger",
    fr: "fre",
    es: "spa",
    it: "ita",
    pt: "por",
    pl: "pol",
    nl: "dut",
    sv: "swe",
    cs: "cze",
    tr: "tur",
    ro: "rum",
    fi: "fin",
    el: "gre",
    hu: "hun",
    zh: "chi",
    ja: "jpn",
    ko: "kor",
    ar: "ara",
    he: "heb",
    la: "lat",
  };

  const FROM3 = {};
  Object.keys(ISO3).forEach((key) => {
    FROM3[ISO3[key]] = key;
  });

  const FROM_NAME = {
    english: "en",
    russian: "ru",
    french: "fr",
    german: "de",
    spanish: "es",
    italian: "it",
    portuguese: "pt",
    polish: "pl",
    dutch: "nl",
    swedish: "sv",
    czech: "cs",
    ukrainian: "uk",
    chinese: "zh",
    japanese: "ja",
    korean: "ko",
    arabic: "ar",
    greek: "el",
    latin: "la",
    finnish: "fi",
    hungarian: "hu",
    romanian: "ro",
    turkish: "tr",
    hebrew: "he",
  };

  function langName(code) {
    const found = LANGS.find((item) => item[0] === code);
    return found ? found[1] : code || "";
  }

  function normalizeLang(value) {
    if (!value) return "";
    const raw = String(Array.isArray(value) ? value[0] : value).trim().toLowerCase();
    if (!raw) return "";
    if (FROM_NAME[raw]) return FROM_NAME[raw];
    if (FROM3[raw]) return FROM3[raw];
    const two = raw.slice(0, 2);
    if (LANGS.some((item) => item[0] === two)) return two;
    if (/^[a-z]{2}$/.test(raw)) return raw;
    return "";
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function fetchJson(url, ms, options) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 15000);
    try {
      const res = await fetch(url, Object.assign({ signal: ctrl.signal }, options || {}));
      const text = await res.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
      if (!res.ok) {
        const error = new Error("http " + res.status);
        error.status = res.status;
        error.data = data;
        error.body = text.slice(0, 180);
        throw error;
      }
      if (data == null) {
        const error = new Error("not-json");
        error.body = text.slice(0, 120);
        throw error;
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function withBackoff(fn, tries) {
    let wait = 900;
    let last;
    for (let i = 0; i < (tries || 4); i += 1) {
      try {
        return await fn();
      } catch (error) {
        last = error;
        if (error && (error.quota || error.hard)) throw error;
        if (i === (tries || 4) - 1) break;
        await sleep(wait);
        wait = Math.min(wait * 2, 12000);
      }
    }
    throw last || new Error("translate");
  }

  function googleUrl(client, text, source, target) {
    const url = new URL("https://translate.googleapis.com/translate_a/single");
    if (client === "dict") {
      const dict = new URL("https://clients5.google.com/translate_a/t");
      dict.searchParams.set("client", "dict-chrome-ex");
      dict.searchParams.set("sl", source || "auto");
      dict.searchParams.set("tl", target);
      dict.searchParams.set("q", text);
      return dict;
    }
    url.searchParams.set("client", "gtx");
    url.searchParams.set("sl", source || "auto");
    url.searchParams.set("tl", target);
    url.searchParams.set("dt", "t");
    url.searchParams.set("q", text);
    return url;
  }

  function readGtx(data) {
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    const text = data[0].map((part) => (Array.isArray(part) ? part[0] || "" : "")).join("").trim();
    const detected = typeof data[2] === "string" ? normalizeLang(data[2]) : "";
    if (!text) return null;
    return { text, detected };
  }

  function readDict(data) {
    if (typeof data === "string" && data.trim()) return data.trim();
    if (!Array.isArray(data)) return "";
    const text = data
      .map((part) => {
        if (typeof part === "string") return part;
        if (Array.isArray(part)) return readDict(part);
        return "";
      })
      .join("")
      .trim();
    return text;
  }

  async function translateGoogle(text, source, target, client) {
    return withBackoff(async () => {
      const data = await fetchJson(googleUrl(client, text, source, target).toString(), 20000);
      if (client === "dict") {
        const out = readDict(data);
        if (!out) throw new Error("empty");
        return { text: out, detected: "" };
      }
      const parsed = readGtx(data);
      if (!parsed) throw new Error("empty");
      return parsed;
    }, 4);
  }

  function splitBytes(text, max) {
    const parts = [];
    let current = "";
    let size = 0;
    for (const char of text) {
      const bytes = new TextEncoder().encode(char).length;
      if (current && size + bytes > max) {
        parts.push(current);
        current = char;
        size = bytes;
      } else {
        current += char;
        size += bytes;
      }
    }
    if (current) parts.push(current);
    return parts;
  }

  let memoryBlocked = false;

  async function translateMemory(text, source, target) {
    if (memoryBlocked) {
      const error = new Error("quota");
      error.quota = true;
      throw error;
    }
    const sl = !source || source === "auto" ? "en" : source;
    const pieces = splitBytes(text, 450);
    const out = [];
    for (const piece of pieces) {
      const url = new URL("https://api.mymemory.translated.net/get");
      url.searchParams.set("q", piece);
      url.searchParams.set("langpair", sl + "|" + target);
      const data = await withBackoff(async () => {
        try {
          return await fetchJson(url.toString(), 15000);
        } catch (error) {
          if (error.status === 429) {
            const quota = new Error("quota");
            quota.quota = true;
            throw quota;
          }
          throw error;
        }
      }, 3);
      const translated = data && data.responseData ? String(data.responseData.translatedText || "") : "";
      if (!translated || data.responseStatus === 429 || /MYMEMORY WARNING/i.test(translated) || data.quotaFinished) {
        memoryBlocked = true;
        const quota = new Error("quota");
        quota.quota = true;
        throw quota;
      }
      out.push(translated.trim());
    }
    return { text: out.join("").trim(), detected: "", engine: "memory" };
  }

  async function translateLlm(text, target, settings) {
    const base = String(settings.apiBase || "https://api.openai.com/v1").replace(/\/$/, "");
    const url = /\/chat\/completions$/.test(base) ? base : base + "/chat/completions";
    const lang = LANG_EN[target] || target;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const res = await fetch(url, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + settings.apiKey,
        },
        body: JSON.stringify({
          model: settings.model || "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                "Translate the user's text into " +
                lang +
                ". Keep blank lines between paragraphs. Do not add notes, quotes, or a preface. Output only the translation.",
            },
            { role: "user", content: text },
          ],
        }),
      });
      if (!res.ok) {
        const error = new Error("llm " + res.status);
        error.status = res.status;
        throw error;
      }
      const data = await res.json();
      const out = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!out || !String(out).trim()) throw new Error("llm-empty");
      return { text: String(out).trim(), detected: "", engine: "llm" };
    } finally {
      clearTimeout(timer);
    }
  }

  function scriptLang(text) {
    const samples = {
      uk: (text.match(/[ІіЇїЄєҐґ]/g) || []).length,
      ru: (text.match(/[А-Яа-яЁё]/g) || []).length,
      el: (text.match(/[\u0370-\u03FF]/g) || []).length,
      he: (text.match(/[\u0590-\u05FF]/g) || []).length,
      ar: (text.match(/[\u0600-\u06FF]/g) || []).length,
      ja: (text.match(/[\u3040-\u30FF]/g) || []).length,
      ko: (text.match(/[\uAC00-\uD7AF]/g) || []).length,
      zh: (text.match(/[\u4E00-\u9FFF]/g) || []).length,
      en: (text.match(/[A-Za-z]/g) || []).length,
    };
    if (samples.uk >= 2) return "uk";
    let best = "";
    let count = 0;
    Object.keys(samples).forEach((key) => {
      if (samples[key] > count) {
        best = key;
        count = samples[key];
      }
    });
    return count > 8 ? best : "";
  }

  async function detectLanguage(text) {
    const sample = String(text || "").slice(0, 700).trim();
    if (!sample) return "";
    try {
      const result = await translateGoogle(sample.slice(0, 400), "auto", "en", "gtx");
      if (result.detected) return result.detected;
    } catch {
      /* script fallback below */
    }
    return scriptLang(sample);
  }

  function chunkParagraphs(paragraphs, max) {
    const limit = max || 1600;
    const chunks = [];
    let current = [];
    let size = 0;
    function pushLong(paragraph) {
      const sentences = paragraph.split(/(?<=[.!?…])\s+/);
      let piece = "";
      sentences.forEach((sentence) => {
        if ((piece + " " + sentence).trim().length > limit && piece) {
          chunks.push([piece.trim()]);
          piece = sentence;
        } else {
          piece = (piece + " " + sentence).trim();
        }
      });
      if (piece) chunks.push([piece]);
    }
    paragraphs.forEach((paragraph) => {
      const text = String(paragraph || "").trim();
      if (!text) return;
      if (text.length > limit) {
        if (current.length) chunks.push(current);
        current = [];
        size = 0;
        pushLong(text);
        return;
      }
      if (current.length && size + text.length + 2 > limit) {
        chunks.push(current);
        current = [text];
        size = text.length;
        return;
      }
      current.push(text);
      size += text.length + 2;
    });
    if (current.length) chunks.push(current);
    return chunks;
  }

  function splitTranslated(text, count) {
    const trimmed = String(text || "").trim();
    if (count <= 1) return [trimmed];
    const blocks = trimmed.split(/\n{2,}/).map((part) => part.trim());
    if (blocks.length === count && blocks.every(Boolean)) return blocks;
    const lines = trimmed.split(/\n+/).map((part) => part.trim()).filter(Boolean);
    if (lines.length === count) return lines;
    return [trimmed];
  }

  let googleDownUntil = 0;

  async function translateText(text, source, target, settings) {
    const sl = source || "auto";
    const errors = [];
    if (settings && settings.custom && settings.apiKey) {
      try {
        return await translateLlm(text, target, settings);
      } catch (error) {
        errors.push(error);
      }
    }
    if (Date.now() >= googleDownUntil) {
      try {
        const result = await translateGoogle(text, sl, target, "gtx");
        result.engine = "google";
        return result;
      } catch (error) {
        errors.push(error);
        googleDownUntil = Date.now() + 20000;
      }
    }
    try {
      const result = await translateGoogle(text, sl, target, "dict");
      result.engine = "dict";
      googleDownUntil = 0;
      return result;
    } catch (error) {
      errors.push(error);
    }
    try {
      return await translateMemory(text, sl === "auto" ? scriptLang(text) || "en" : sl, target);
    } catch (error) {
      errors.push(error);
    }
    const last = errors[errors.length - 1] || new Error("translate");
    if (errors.some((error) => error && error.quota) && errors.length > 1) last.quota = memoryBlocked;
    throw last;
  }

  async function sha(text) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 20);
  }

  Knigi.translate = {
    LANGS,
    LANG_EN,
    ISO3,
    langName,
    normalizeLang,
    sleep,
    chunkParagraphs,
    splitTranslated,
    detectLanguage,
    translateText,
    sha,
    scriptLang,
  };
})();
