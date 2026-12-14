// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: book-open;

const SCRIPT_VERSION = "1.6.2";

/*
 * 英文日文每日一單字
 * --------------------------------------------
 * 顯示：中文 / English / 日文 / ひらがな
 * 背景：依「今日所在地天氣」自動切換（晴、夜晴、多雲、雨、雪、雷雨、霧）
 * 單字：Google AI Studio（Gemini API 免費額度），每天每等級只呼叫一次
 * 等級：長按小工具 → 編輯小工具 → Parameter 輸入「初級 / 中級 / 進階」（空白 = 初級）
 * API Key：第一次在 Scriptable 裡執行時會跳出輸入框，存在 iPhone 鑰匙圈（Keychain）
 * 更新：每天自動檢查 GitHub，有新版會自己換掉這支腳本（下次執行生效）
 * 單字庫：出過的字都存在 words_db.json（iCloud 可用時存 iCloud），可在 App 內複習
 * 上一個 / 下一個：中、大型小工具右下角的「‹ ›」會打開 Scriptable 的單字卡
 */

// ================== 設定 ==================
const UPDATE_URL = "https://raw.githubusercontent.com/spikeapple/iPhone-DailyWord/main/DailyWord.js";
const UPDATE_CHECK_HOURS = 24;
const KEYCHAIN_KEY = "dailyword_gemini_api_key";
// 依序嘗試的模型，第一個失敗會換下一個
// 備用模型清單：程式每天會先問 Google 可用的 Flash 模型，查不到才用這份
const GEMINI_MODELS = ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-flash-latest"];
const GEMINI_MAX_TRIES = 3;      // 一次最多試幾個模型（小工具執行時間有限）
const WEATHER_CACHE_MIN = 30;     // 天氣快取分鐘數
const RETRY_GEMINI_MIN = 30;      // 用備用單字時，多久後再試一次 Gemini
const AVOID_MAX = 500;            // 送進 prompt 的「避免清單」最多幾個英文字
const GEMINI_DUP_RETRY = 3;       // Gemini 回傳重複字時，最多重抽幾次
const EXTRA_MAX_PER_DAY = 20;     // 每個等級每天最多「額外加出」幾個新字（按下一個）
const DEFAULT_LEVEL = "初級";

const LEVELS = {
  "初級": "初級：台灣國中英文程度、日檢 N5～N4。最基本、天天會用到的日常名詞、動詞或形容詞。",
  "中級": "中級：多益 600 分、日檢 N3。生活中常遇到但初學者可能還不會的詞（購物、交通、家事、身體、職場日常）。",
  "進階": "進階：多益 800 分以上、日檢 N2～N1。仍然是生活會用到的詞，但較正式或較難（合約、醫療、金錢、租屋、工作）。",
};

// 讓每天主題不一樣，增加變化
const THEMES = ["食物與飲料", "廚房用品", "天氣與季節", "交通與出行", "購物", "家裡的物品", "身體與健康",
  "衣服與配件", "工作與辦公室", "學校", "休閒娛樂", "動物", "自然", "城市與建築", "情緒與感受",
  "家事", "金錢", "時間與日期", "旅行", "常用動作（動詞）", "形容詞（外觀或感覺）", "餐廳", "科技與手機"];

// ================== 備用單字（斷網或 API 出錯時使用）==================
const BACKUP = {
  "初級": [
    ["雨傘", "Umbrella", "傘", "かさ"], ["蘋果", "Apple", "りんご", "りんご"], ["早餐", "Breakfast", "朝ご飯", "あさごはん"],
    ["水", "Water", "水", "みず"], ["椅子", "Chair", "椅子", "いす"], ["時鐘", "Clock", "時計", "とけい"],
    ["鞋子", "Shoes", "靴", "くつ"], ["電車", "Train", "電車", "でんしゃ"], ["窗戶", "Window", "窓", "まど"],
    ["朋友", "Friend", "友達", "ともだち"], ["貓", "Cat", "猫", "ねこ"], ["天氣", "Weather", "天気", "てんき"],
    ["書", "Book", "本", "ほん"], ["吃", "Eat", "食べる", "たべる"], ["睡覺", "Sleep", "寝る", "ねる"],
  ],
  "中級": [
    ["收據", "Receipt", "領収書", "りょうしゅうしょ"], ["冰箱", "Refrigerator", "冷蔵庫", "れいぞうこ"],
    ["預約", "Reservation", "予約", "よやく"], ["洗衣機", "Washing machine", "洗濯機", "せんたくき"],
    ["垃圾", "Garbage", "ゴミ", "ごみ"], ["便利商店", "Convenience store", "コンビニ", "コンビニ"],
    ["塞車", "Traffic jam", "渋滞", "じゅうたい"], ["感冒", "Cold", "風邪", "かぜ"],
    ["牙膏", "Toothpaste", "歯磨き粉", "はみがきこ"], ["打折", "Discount", "割引", "わりびき"],
    ["行李", "Luggage", "荷物", "にもつ"], ["薪水", "Salary", "給料", "きゅうりょう"],
    ["遲到", "Be late", "遅刻", "ちこく"], ["習慣", "Habit", "習慣", "しゅうかん"], ["鄰居", "Neighbor", "隣人", "りんじん"],
  ],
  "進階": [
    ["過敏", "Allergy", "アレルギー", "アレルギー"], ["分期付款", "Installment", "分割払い", "ぶんかつばらい"],
    ["保固", "Warranty", "保証", "ほしょう"], ["拖延", "Procrastination", "先延ばし", "さきのばし"],
    ["退款", "Refund", "返金", "へんきん"], ["處方箋", "Prescription", "処方箋", "しょほうせん"],
    ["通勤", "Commute", "通勤", "つうきん"], ["失眠", "Insomnia", "不眠症", "ふみんしょう"],
    ["加班", "Overtime", "残業", "ざんぎょう"], ["省錢", "Economize", "節約", "せつやく"],
    ["保險", "Insurance", "保険", "ほけん"], ["鬧鐘", "Alarm clock", "目覚まし時計", "めざましどけい"],
    ["維修", "Repair", "修理", "しゅうり"], ["遺失物", "Lost item", "落とし物", "おとしもの"], ["押金", "Deposit", "敷金", "しききん"],
  ],
};

// ================== 檔案與共用函式 ==================
const fm = FileManager.local();
const DIR = fm.joinPath(fm.documentsDirectory(), "DailyWord");
if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
const CACHE_FILE = fm.joinPath(DIR, "word_cache.json");     // 只留「幾點試過 Gemini」，單字本身改存單字庫
const HISTORY_FILE = fm.joinPath(DIR, "history.json");      // 舊版的出題紀錄，只讀不寫（相容用）
const WEATHER_FILE = fm.joinPath(DIR, "weather_cache.json");
const NAV_FILE = fm.joinPath(DIR, "nav_state.json");        // 每個等級「目前在看哪個字」

function readJSON(path, fallback) {
  try { return fm.fileExists(path) ? JSON.parse(fm.readString(path)) : fallback; } catch (e) { return fallback; }
}
function writeJSON(path, obj) { fm.writeString(path, JSON.stringify(obj)); }

// ---- 單字庫的存放位置：腳本放在 iCloud 就存 iCloud（多支裝置共用），否則存本機 ----
let store = fm;
let onICloud = false;
let SDIR = DIR;
try {
  if (String(module.filename).includes("Mobile Documents")) {
    const ic = FileManager.iCloud();
    const d = ic.joinPath(ic.documentsDirectory(), "DailyWord");
    if (!ic.fileExists(d)) ic.createDirectory(d, true);
    store = ic; onICloud = true; SDIR = d;
  }
} catch (e) { store = fm; onICloud = false; SDIR = DIR; }
const DB_FILE = store.joinPath(SDIR, "words_db.json");

// 讀單字庫用：iCloud 的檔案可能還沒下載，先下載再讀。檔案不存在回傳 fallback；壞掉的 JSON 會丟錯。
async function readStore(path, fallback) {
  if (onICloud) { try { await store.downloadFileFromiCloud(path); } catch (e) { /* 檔案可能還不存在 */ } }
  if (!store.fileExists(path)) return fallback;
  return JSON.parse(store.readString(path));
}
function writeStore(path, obj) {
  try { store.writeString(path, JSON.stringify(obj)); }
  catch (e) { console.warn("寫入單字庫失敗：" + e.message); }
}

function todayKey(d = new Date()) {
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

function normalizeLevel(p) {
  const s = (p || "").trim().toLowerCase();
  if (!s) return DEFAULT_LEVEL;
  if (s.startsWith("中") || s === "2" || s.startsWith("mid") || s.startsWith("inter")) return "中級";
  if (s.startsWith("進") || s.startsWith("高") || s === "3" || s.startsWith("adv")) return "進階";
  return "初級";
}

// 讀音對齊（v1.4.0 / v1.5.3，兩支程式同一份）：
// 把日文切成「要讀音的段（漢字、々〆ヶ、數字）」和「固定段（假名、標點、英文）」，在讀音裡找所有可能的切法，
// 挑「每個漢字約 2 個假名」最接近的那一組（舊做法用非貪婪正規式，遇到助詞會切錯，例如「一日に」→ 一日：いち）。
// 回傳 [{ t: 日文原文, r: 讀音（固定段為 ""）, read: 是否為要讀音的段 }]；對不起來回傳 null。
function alignKana(ja, kana) {
  try {
    ja = String(ja || ""); kana = String(kana || "").replace(/\s+/g, "");
    if (!ja || !kana) return null;
    const RUN = /[一-鿿㐀-䶿々〆ヶ0-9０-９]+|[^一-鿿㐀-䶿々〆ヶ0-9０-９]+/g;
    const IS_READ = /^[一-鿿㐀-䶿々〆ヶ0-9０-９]/;
    const toHira = s => s.replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    const segs = (ja.match(RUN) || []).map(p => IS_READ.test(p)
      ? { t: p, read: true }
      : { t: p, read: false, n: toHira(p).replace(/\s+/g, "") });
    const K = toHira(kana);                       // 和 kana 等長，位置可以直接對回去
    let best = null, bestScore = Infinity, steps = 0;
    const caps = [];
    const go = (i, pos, score) => {
      if (++steps > 20000 || score >= bestScore) return;
      if (i === segs.length) { if (pos === K.length) { bestScore = score; best = caps.slice(); } return; }
      const s = segs[i];
      if (!s.read) { if (K.startsWith(s.n, pos)) go(i + 1, pos + s.n.length, score); return; }
      const want = s.t.length * 2, maxLen = Math.min(K.length - pos, s.t.length * 4 + 2);
      const lens = [];
      for (let l = 1; l <= maxLen; l++) lens.push(l);
      lens.sort((a, b) => Math.abs(a - want) - Math.abs(b - want));   // 先試最像的長度，早點找到解、後面剪枝
      for (const l of lens) { caps.push([pos, l]); go(i + 1, pos + l, score + Math.abs(l - want)); caps.pop(); }
    };
    go(0, 0, 0);
    if (!best) return null;
    let ci = 0;
    return segs.map(s => {
      if (!s.read) return { t: s.t, r: "", read: false };
      const [p, l] = best[ci++];
      return { t: s.t, r: kana.substr(p, l), read: true };
    });
  } catch (e) { return null; }
}

// 讀音校正：Gemini 常把片假名（例如「スマホ」）也寫成平假名「すまほ」。
// v1.4.0 / v1.5.3：先對齊，再把「固定段」換回日文原文（片假名就回來了），漢字的讀音不動。
// 舊做法是整句字串替換，會誤傷別處的平假名（「バスを飛ばす」→「バスをとバス」）。對不起來就原樣回傳。
function fixKana(ja, kana) {
  ja = String(ja || ""); kana = String(kana || "");
  if (!ja || !kana) return kana;
  const a = alignKana(ja, kana);
  if (!a) return kana;
  return a.map(x => x.read ? x.r : x.t).join("");
}

// 讀音（kana）裡不應該有漢字；有的話代表 Gemini 沒有把漢字轉成假名
const KANJI_RE = /[一-鿿㐀-䶿々〆]/;

function cleanWord(w) {
  const t = v => String(v || "").trim();
  let en = t(w.en);
  if (en) en = en.charAt(0).toUpperCase() + en.slice(1);
  return { zh: t(w.zh), en, ja: t(w.ja), kana: fixKana(t(w.ja), t(w.kana)) };
}

// ================== Gemini ==================
// avoidList：不要再出的英文字（陣列）；salt：同一天要多個字時讓主題不一樣
async function askGemini(level, avoidList, salt = 0) {
  const key = Keychain.contains(KEYCHAIN_KEY) ? Keychain.get(KEYCHAIN_KEY) : "";
  if (!key) throw new Error("尚未設定 API Key");
  const date = todayKey();
  const theme = THEMES[hashStr(date + level + (salt ? "#" + salt : "")) % THEMES.length];
  const avoid = avoidList.join(", ");
  const prompt =
`你是英文與日文的單字老師。請出「今天的一個單字」給台灣的學習者。
等級：${LEVELS[level]}
今天的主題：${theme}
規則：
1. 必須是日常生活常見、實用的詞，不要冷門、專業術語或人名地名。
2. zh：繁體中文（台灣用語），2～6 個字為佳。
3. en：英文單字（必要時可用 2～3 字的片語），第一個字母大寫。
4. ja：日本人日常最自然的寫法（平常寫漢字就用漢字，平常寫假名就用假名，外來語用片假名）。
5. kana：ja 的讀音，用平假名；如果 ja 是片假名外來語，kana 就填跟 ja 一樣。
6. 不要使用以下已經出過的英文單字：${avoid || "（無）"}`;

  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 1.0,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: { zh: { type: "STRING" }, en: { type: "STRING" }, ja: { type: "STRING" }, kana: { type: "STRING" } },
        required: ["zh", "en", "ja", "kana"],
      },
    },
  };

  const models = (await geminiModels(key)).slice(0, GEMINI_MAX_TRIES);
  const fails = [];
  for (const model of models) {
    const r = await callModel(key, model, body);
    if (r.word) { rememberGoodModel(model); return r.word; }
    fails.push(`${model}：${r.reason}`);
  }
  const err = new Error(summarizeFails(fails));
  err.details = fails;
  throw err;
}

// 把 Gemini 的錯誤翻成看得懂的短句
function explainError(status, msg) {
  const m = (msg || "").toLowerCase();
  if (status === 429 || m.includes("quota") || m.includes("resource_exhausted") || m.includes("rate")) return "額度用完或太頻繁（429）";
  if (status === 503 || m.includes("overloaded") || m.includes("unavailable")) return "伺服器忙碌（503）";
  if (status === 404 || m.includes("not found") || m.includes("no longer available") || m.includes("not supported")) return "模型不能用（404）";
  if (status === 400 && m.includes("api key")) return "API Key 無效";
  if (status === 403) return "沒有權限（403），請檢查 API Key";
  return (status ? `HTTP ${status}：` : "") + (msg || "未知錯誤").slice(0, 80);
}

function summarizeFails(fails) {
  if (!fails.length) return "找不到可用的 Gemini 模型";
  const reasons = [...new Set(fails.map(f => f.split("：").slice(1).join("：")))];
  return reasons.join("；");
}

// 呼叫一個模型；回傳 { word } 或 { reason, raw }
async function callModel(key, model, body) {
  const req = new Request(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`);
  req.method = "POST";
  req.timeoutInterval = 12;
  req.headers = { "Content-Type": "application/json", "x-goog-api-key": key };
  req.body = JSON.stringify(body);
  try {
    const res = await req.loadJSON();
    const status = req.response ? req.response.statusCode : 0;
    if (res.error) return { reason: explainError(res.error.code || status, res.error.message), raw: res.error.message };
    const text = res.candidates[0].content.parts.map(p => p.text || "").join("");
    const w = cleanWord(JSON.parse(text));
    if (!w.zh || !w.en || !w.ja) return { reason: "回傳欄位不完整" };
    return { word: w };
  } catch (e) {
    return { reason: "連線失敗：" + e.message.slice(0, 60), raw: e.message };
  }
}

// 問 Google 這把 Key 現在能用哪些 Flash 模型（每天查一次），查不到就用 GEMINI_MODELS
const MODELS_FILE = fm.joinPath(DIR, "models.json");
async function geminiModels(key, force = false) {
  const saved = readJSON(MODELS_FILE, {});
  if (!force && saved.v === 2 && saved.time && Date.now() - saved.time < 24 * 3600000 && saved.list && saved.list.length) return saved.list;
  let found = [];
  try {
    const req = new Request("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000");
    req.timeoutInterval = 15;
    req.headers = { "x-goog-api-key": key };
    const res = await req.loadJSON();
    const verOf = n => { const m = n.match(/gemini-(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
    found = (res.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => m.name.replace(/^models\//, ""))
      .filter(n => /^gemini-/.test(n) && /flash/.test(n) && !/image|tts|audio|live|embed|vision|thinking|exp/.test(n))
      .filter(n => !/omni/.test(n))
      // 出單字不需要大模型：輕量版（lite）反應快、不會逾時，排最前面；同類中 -latest 和新版號優先，preview 排後面
      .sort((a, b) => {
        const score = n => (/lite/.test(n) ? 10000 : 0) + (/-latest$/.test(n) ? 1000 : 0) + verOf(n) * 10 - (/preview/.test(n) ? 500 : 0) - (/-\d{3,}$/.test(n) ? 1 : 0);
        return score(b) - score(a);
      });
  } catch (e) { console.warn("查詢模型清單失敗：" + e.message); }
  const good = saved.good ? [saved.good] : [];
  const list = [...new Set([...good, ...found.slice(0, 4), ...GEMINI_MODELS])].slice(0, 5);
  if (found.length) writeJSON(MODELS_FILE, { v: 2, time: Date.now(), list, found, good: saved.good });
  return list;
}

// 記住上次成功的模型，下次第一個就試它
function rememberGoodModel(model) {
  const saved = readJSON(MODELS_FILE, {});
  if (saved.good === model) return;
  saved.good = model;
  if (saved.list) saved.list = [model, ...saved.list.filter(m => m !== model)];
  writeJSON(MODELS_FILE, saved);
}

// 診斷：逐一測試每個模型，回傳文字報告
async function testGemini() {
  const key = Keychain.contains(KEYCHAIN_KEY) ? Keychain.get(KEYCHAIN_KEY) : "";
  if (!key) return "尚未設定 API Key";
  const models = await geminiModels(key, true);
  const saved = readJSON(MODELS_FILE, {});
  const body = { contents: [{ role: "user", parts: [{ text: '回傳 JSON：{"zh":"蘋果","en":"Apple","ja":"りんご","kana":"りんご"}' }] }],
    generationConfig: { responseMimeType: "application/json" } };
  const lines = [`這把 Key 可用的 Flash 模型：${(saved.found || []).join(", ") || "（查不到，改用內建清單）"}`, ""];
  for (const m of models) {
    const r = await callModel(key, m, body);
    if (r.word) rememberGoodModel(m);
    lines.push(r.word ? `✅ ${m}` : `❌ ${m}：${r.reason}`);
  }
  return lines.join("\n");
}

// 最後手段：備用表第一個（不管有沒有重複）
function backupWord(level) {
  const list = BACKUP[level];
  const r = list[hashStr(todayKey()) % list.length];
  return { zh: r[0], en: r[1], ja: r[2], kana: r[3] };
}

// 備用表裡挑一個單字庫還沒有的；全都出過就回傳 null
function pickBackup(level, others) {
  const list = BACKUP[level];
  const start = hashStr(todayKey() + level) % list.length;
  for (let i = 0; i < list.length; i++) {
    const r = list[(start + i) % list.length];
    const w = { zh: r[0], en: r[1], ja: r[2], kana: r[3] };
    if (!isDup(w, others)) return w;
  }
  return null;
}

// ================== 單字庫（words_db.json）==================
// 每筆：{ id, level, date, en, zh, ja, kana, source: "gemini"|"backup", createdAt }
let _db = null;

function normEn(s) { return String(s || "").toLowerCase().trim().replace(/^(a|an|the)\s+/, ""); }
function isDup(w, list) {          // 英文（正規化後）或日文相同就算重複，跨等級也算
  const e = normEn(w.en), j = String(w.ja || "").trim();
  return list.some(r => normEn(r.en) === e || (j && String(r.ja || "").trim() === j));
}
function byCreated(a, b) { return a.createdAt - b.createdAt; }
function makeId() { return Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36); }
function makeRecord(level, w, source, date, createdAt) {
  return { id: makeId(), level, date, en: w.en, zh: w.zh, ja: w.ja, kana: w.kana || "", source, createdAt };
}
function recToWord(r) { return { zh: r.zh, en: r.en, ja: r.ja, kana: r.kana }; }
function isTodayBackup(r, level) { return r.level === level && r.date === todayKey() && r.source === "backup"; }

async function loadDB() {
  if (_db) return _db;
  let exists = true, data = null;
  try {
    data = await readStore(DB_FILE, null);
    if (data === null) exists = false;
  } catch (e) {                       // 檔案壞掉：留一份備份再重建，不要直接蓋掉
    console.warn("單字庫讀取失敗：" + e.message);
    try { store.copy(DB_FILE, store.joinPath(SDIR, "words_db.bad-" + Date.now() + ".json")); } catch (e2) { }
    data = [];
  }
  _db = Array.isArray(data) ? data : [];
  for (const r of _db) if (r && r.kana) r.kana = fixKana(r.ja, r.kana);   // 舊資料顯示時也校正
  if (!exists) {                      // 第一次：把舊版 word_cache.json 的今日單字搬進來
    const cache = readJSON(CACHE_FILE, {});
    for (const level of Object.keys(LEVELS)) {
      const c = cache[level];
      if (!c || !c.word || !c.word.en) continue;
      const w = cleanWord(c.word);
      if (isDup(w, _db)) continue;
      _db.push(makeRecord(level, w, c.source === "backup" ? "backup" : "gemini", c.date || todayKey(), c.lastTry || Date.now()));
    }
    writeStore(DB_FILE, _db);
  }
  return _db;
}
async function saveDB() { writeStore(DB_FILE, _db || []); }

function levelList(db, level) { return db.filter(r => r.level === level).sort(byCreated); }

// 避免清單：舊版 history.json + 單字庫（最近的 AVOID_MAX 個）+ 這次已經被判重複的字
function buildAvoid(others, rejected) {
  const hist = readJSON(HISTORY_FILE, []);
  const dbEn = others.slice().sort(byCreated).map(r => r.en);
  const seen = new Set(), all = [];
  for (const e of [].concat(Array.isArray(hist) ? hist : [], dbEn, rejected)) {
    const k = normEn(e);
    if (k && !seen.has(k)) { seen.add(k); all.push(e); }
  }
  return all.slice(-AVOID_MAX);
}

// 向 Gemini 要一個新字；重複就加進避免清單重抽（最多 GEMINI_DUP_RETRY 次）。
// 回傳 { word, source } ；Gemini 出錯回傳 { word: null, error }
async function produceWord(level, others, salt = 0) {
  const rejected = [];
  let lastDup = null, kanjiRetried = false;
  for (let t = 0; t <= GEMINI_DUP_RETRY; t++) {
    let w;
    try { w = await askGemini(level, buildAvoid(others, rejected), salt + t); }   // 重抽時換主題
    catch (e) { console.warn("Gemini 失敗：" + e.message); return { word: null, source: "backup", error: e }; }
    if (!isDup(w, others)) {
      // 讀音裡還有漢字（Gemini 偷懶沒轉成假名）：重抽一次（不進避免清單）；重抽用完或已經是最後一次就照收
      if (KANJI_RE.test(w.kana) && !kanjiRetried && t < GEMINI_DUP_RETRY) {
        kanjiRetried = true;
        console.warn("讀音含漢字，重抽：" + w.ja + " / " + w.kana);
        continue;
      }
      return { word: w, source: "gemini" };
    }
    console.warn("Gemini 回傳重複的字：" + w.en);
    lastDup = w; rejected.push(w.en);
  }
  const b = pickBackup(level, others);
  if (b) return { word: b, source: "backup" };
  return { word: lastDup, source: "gemini", dup: true };   // 備用字也都出過，只好接受重複
}

// 今天這個等級的「主要單字」（桌面小工具預設顯示的字）
async function getWord(level, force = false) {
  const db = await loadDB();
  const today = todayKey(), now = Date.now();
  const cache = readJSON(CACHE_FILE, {});
  const mine = db.filter(r => r.level === level && r.date === today).sort(byCreated);
  const firstG = mine.find(r => r.source === "gemini");
  const bk = mine.find(r => r.source === "backup");
  const c = cache[level];
  if (!force) {
    if (firstG) return recToWord(firstG);
    if (bk && c && c.date === today && c.lastTry && now - c.lastTry < RETRY_GEMINI_MIN * 60000) return recToWord(bk);
  }
  const target = force ? (firstG || bk) : bk;                       // 成功時要被換掉的那一筆
  const others = db.filter(r => r !== target && !isTodayBackup(r, level));
  const res = await produceWord(level, others, 0);

  let rec;
  if (res.word && res.source === "gemini") {
    rec = makeRecord(level, res.word, "gemini", today, target ? target.createdAt : now);
    for (let i = db.length - 1; i >= 0; i--) if (db[i] === target || isTodayBackup(db[i], level)) db.splice(i, 1);   // 備用字不留
    db.push(rec);
  } else if (target) {
    rec = target;                                                    // 失敗就維持原本那個字
  } else {
    const w = res.word || pickBackup(level, others) || backupWord(level);
    rec = makeRecord(level, w, "backup", today, now);
    db.push(rec);
  }
  await saveDB();
  cache[level] = { date: today, source: rec.source, lastTry: now };
  writeJSON(CACHE_FILE, cache);
  return recToWord(rec);
}

// ================== 上一個 / 下一個（nav_state.json）==================
// nav[level] = { date, id, extraDate, extraCount }：date 不是今天就視為無效
function readNav() { return readJSON(NAV_FILE, {}); }
function setNav(nav, level, rec) {
  nav[level] = Object.assign({}, nav[level], { date: todayKey(), id: rec.id });
  writeJSON(NAV_FILE, nav);
}
function todayRec(list) {
  const td = list.filter(r => r.date === todayKey());
  return td.find(r => r.source === "gemini") || td[0] || null;
}
function currentRec(db, level, nav) {
  const list = levelList(db, level);
  const s = nav[level];
  if (s && s.date === todayKey()) { const r = list.find(x => x.id === s.id); if (r) return r; }
  return todayRec(list);
}

// 小工具要顯示的字：有「正在看」的字就顯示它，否則是今天的字
async function widgetWord(level) {
  const nav = readNav(), s = nav[level];
  if (s && s.date === todayKey()) {
    const db = await loadDB();
    const r = db.find(x => x.id === s.id && x.level === level);
    if (r) return recToWord(r);
  }
  return await getWord(level);
}

// 回傳 { notice }（有訊息要顯示在卡片上）
async function navigate(level, dir) {
  const db = await loadDB(), nav = readNav();
  const list = levelList(db, level);
  const cur = currentRec(db, level, nav);
  const idx = cur ? list.indexOf(cur) : -1;
  if (dir === "prev") {
    if (idx <= 0) return { notice: "已經是第一個字" };
    setNav(nav, level, list[idx - 1]);
    return {};
  }
  if (idx >= 0 && idx < list.length - 1) { setNav(nav, level, list[idx + 1]); return {}; }

  // 已經在最後一個：請 Gemini 再出一個新字
  const today = todayKey(), n = nav[level] || {};
  const cnt = n.extraDate === today ? (n.extraCount || 0) : 0;
  if (cnt >= EXTRA_MAX_PER_DAY) return { notice: `今天加出的單字已達上限（${EXTRA_MAX_PER_DAY} 個）` };
  const salt = db.filter(r => r.level === level && r.date === today).length;
  const res = await produceWord(level, db, salt);
  if (!res.word) return { notice: "產生新字失敗：" + (res.error ? res.error.message : "未知原因") };
  const rec = makeRecord(level, res.word, res.source, today, Date.now());
  db.push(rec);
  await saveDB();
  nav[level] = Object.assign({}, n, { date: today, id: rec.id, extraDate: today, extraCount: cnt + 1 });
  writeJSON(NAV_FILE, nav);
  return {};
}

// ================== 天氣（Open-Meteo，免費免 Key）==================
async function getLocation() {
  const saved = readJSON(WEATHER_FILE, {});
  try {
    Location.setAccuracyToThreeKilometers();
    const loc = await Location.current();
    return { lat: loc.latitude, lon: loc.longitude };
  } catch (e) {
    if (saved.lat != null) return { lat: saved.lat, lon: saved.lon };
    return { lat: 25.033, lon: 121.565 }; // 抓不到定位時預設台北
  }
}

function codeToScene(code, isDay) {
  if ([95, 96, 99].includes(code)) return "thunder";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return isDay ? "rain" : "rain_night";
  if (code === 45 || code === 48) return "fog";
  if (code === 2 || code === 3) return isDay ? "cloudy" : "cloudy_night";
  return isDay ? "clear" : "clear_night";
}

// 兩點距離（公里）
function distKm(a, b, c, d) {
  const R = 6371, r = Math.PI / 180;
  const x = (d - b) * r * Math.cos(((a + c) / 2) * r), y = (c - a) * r;
  return Math.sqrt(x * x + y * y) * R;
}

// 從反查結果挑「區」：優先挑以 區/区/鄉/鎮 結尾的名稱，否則用 locality
function pickDistrict(p) {
  const cands = [p.subLocality, p.locality, p.subAdministrativeArea, p.administrativeArea].filter(Boolean);
  return cands.find(s => /[區区鄉鎮]$/.test(s)) || p.locality || cands[0] || "";
}

async function getPlace(lat, lon, saved) {
  if (saved.place && saved.lat != null && distKm(lat, lon, saved.lat, saved.lon) < 1) return saved.place;
  try {
    const res = await Location.reverseGeocode(lat, lon, "zh_TW");
    if (res && res.length) return pickDistrict(res[0]);
  } catch (e) { console.warn("地名反查失敗：" + e.message); }
  return saved.place || "";
}

// 回傳 { scene, temp, hi, lo, place }；temp/hi/lo 可能是 null（抓不到時）
async function getWeather() {
  const saved = readJSON(WEATHER_FILE, {});
  const fresh = saved.time && Date.now() - saved.time < WEATHER_CACHE_MIN * 60000;
  if (fresh && saved.scene && saved.temp != null) {
    return { scene: saved.scene, temp: saved.temp, hi: saved.hi, lo: saved.lo, place: saved.place || "" };
  }
  try {
    const { lat, lon } = await getLocation();
    const req = new Request(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}` +
      `&current=weather_code,is_day,temperature_2m&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto`);
    req.timeoutInterval = 15;
    const res = await req.loadJSON();
    const scene = codeToScene(res.current.weather_code, res.current.is_day === 1);
    const num = v => (typeof v === "number" ? Math.round(v) : null);
    const temp = num(res.current.temperature_2m);
    const hi = num(res.daily && res.daily.temperature_2m_max && res.daily.temperature_2m_max[0]);
    const lo = num(res.daily && res.daily.temperature_2m_min && res.daily.temperature_2m_min[0]);
    const place = await getPlace(lat, lon, saved);
    writeJSON(WEATHER_FILE, { time: Date.now(), scene, temp, hi, lo, place, lat, lon, code: res.current.weather_code });
    return { scene, temp, hi, lo, place };
  } catch (e) {
    console.warn("天氣取得失敗：" + e.message);
    if (saved.scene) return { scene: saved.scene, temp: saved.temp ?? null, hi: saved.hi ?? null, lo: saved.lo ?? null, place: saved.place || "" };
    const h = new Date().getHours();
    return { scene: (h >= 6 && h < 18) ? "clear" : "clear_night", temp: null, hi: null, lo: null, place: "" };
  }
}

async function getScene() { return (await getWeather()).scene; }

// ================== 自動更新 ==================
const UPDATE_FILE = fm.joinPath(DIR, "update.json");

function versionNewer(a, b) {           // a 是否比 b 新
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}

// 回傳 { status: "updated" | "latest" | "skipped" | "error", version, message }
async function checkUpdate(force = false) {
  const info = readJSON(UPDATE_FILE, {});
  if (!force && info.lastCheck && Date.now() - info.lastCheck < UPDATE_CHECK_HOURS * 3600000) return { status: "skipped" };
  try {
    const req = new Request(UPDATE_URL + "?t=" + Date.now());
    req.timeoutInterval = 15;
    const code = await req.loadString();
    const m = code.match(/const SCRIPT_VERSION = "([\d.]+)"/);
    if (!m || code.length < 5000 || !code.includes("// ==== SCENE END ====")) throw new Error("下載內容不完整");
    writeJSON(UPDATE_FILE, { lastCheck: Date.now(), remote: m[1] });
    if (!versionNewer(m[1], SCRIPT_VERSION)) return { status: "latest", version: SCRIPT_VERSION };
    const path = module.filename;
    const sfm = path.includes("Mobile Documents") ? FileManager.iCloud() : FileManager.local();
    sfm.writeString(path, code);
    // 同一個資料夾裡已經存在的「每日一單字.js」「每日一單字-初級/中級/進階.js」也一起換成新版（不存在的不建立）
    const dir = path.substring(0, path.lastIndexOf("/"));
    const siblings = [`${LEVEL_SCRIPT_BASE}.js`, ...Object.keys(LEVELS).map(lv => `${LEVEL_SCRIPT_BASE}-${lv}.js`)];
    for (const name of siblings) {
      try {
        const p = sfm.joinPath(dir, name);
        if (p === path || !sfm.fileExists(p)) continue;
        sfm.writeString(p, code);
      } catch (e) { console.warn("更新同資料夾腳本失敗（" + name + "）：" + e.message); }
    }
    return { status: "updated", version: m[1] };
  } catch (e) {
    console.warn("檢查更新失敗：" + e.message);
    writeJSON(UPDATE_FILE, { lastCheck: Date.now(), error: e.message });
    return { status: "error", message: e.message };
  }
}

// ==== SCENE START ====
// 背景繪製（這一段也會被 build_preview.ps1 抽到電腦預覽頁使用，請保留上下標記）
const SCENES = {
  clear:        { top: "#3D8FE8", bottom: "#9FD3FF", label: "晴天" },
  clear_night:  { top: "#0A1A36", bottom: "#27477A", label: "晴朗夜晚" },
  cloudy:       { top: "#6F8CA8", bottom: "#C3D1DE", label: "多雲" },
  cloudy_night: { top: "#232D3B", bottom: "#46536A", label: "多雲夜晚" },
  rain:         { top: "#34495E", bottom: "#6B8196", label: "下雨" },
  rain_night:   { top: "#151E29", bottom: "#34445A", label: "夜雨" },
  snow:         { top: "#7E97B3", bottom: "#D9E4EF", label: "下雪" },
  thunder:      { top: "#161B26", bottom: "#3A4459", label: "雷雨" },
  fog:          { top: "#8C979F", bottom: "#CDD3D8", label: "起霧" },
};

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbToHex(r, g, b) { return "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join(""); }

function fillGradient(ctx, W, H, top, bottom) {
  const a = hexToRgb(top), b = hexToRgb(bottom), N = 64;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    ctx.setFillColor(new Color(rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)));
    ctx.fillRect(new Rect(0, (H / N) * i, W, H / N + 1));
  }
}

function circle(ctx, x, y, r, hex, alpha) {
  ctx.setFillColor(new Color(hex, alpha));
  ctx.fillEllipse(new Rect(x - r, y - r, r * 2, r * 2));
}

function cloud(ctx, cx, cy, s, hex, alpha) {
  const parts = [[-1.0, 0.25, 0.55], [-0.45, -0.1, 0.7], [0.25, -0.25, 0.8], [0.95, 0.15, 0.6], [0.1, 0.3, 0.65]];
  for (const [dx, dy, r] of parts) circle(ctx, cx + dx * s, cy + dy * s, r * s, hex, alpha);
}

// 把雲放在四個角落（corner: "tl" "tr" "bl" "br"）；ix/iy 是中心離邊的比例，可以是負的（往外超出邊界）
// 大小有上限（不超過寬度的 12.5%×size/0.25），這樣雲不會伸進中間的文字區
function cornerCloud(ctx, W, H, corner, size, hex, alpha, ix = 0.05, iy = 0.04) {
  const U = Math.min(W, H);
  const s = Math.min(U * size, W * size * 0.5);
  const x = corner.charAt(1) === "l" ? W * ix : W * (1 - ix);
  const y = corner.charAt(0) === "t" ? H * iy : H * (1 - iy);
  cloud(ctx, x, y, s, hex, alpha);
}

function drawScene(ctx, W, H, scene, seed) {
  const cfg = SCENES[scene] || SCENES.clear;
  const rnd = makeRng(seed);
  fillGradient(ctx, W, H, cfg.top, cfg.bottom);
  const U = Math.min(W, H);

  if (scene === "clear") {
    const sx = W * 0.86, sy = H * 0.5, r = U * 0.16;   // 右側中間（右上角留給地名）
    for (let i = 6; i >= 1; i--) circle(ctx, sx, sy, r * (1 + i * 0.35), "#FFF6C8", 0.07);
    circle(ctx, sx, sy, r, "#FFE27A", 1);
    cornerCloud(ctx, W, H, "bl", 0.18, "#FFFFFF", 0.35, 0.03, 0.04);
  }
  if (scene === "clear_night") {
    for (let i = 0; i < 55; i++) circle(ctx, rnd() * W, rnd() * H * 0.9, U * (0.004 + rnd() * 0.008), "#FFFFFF", 0.4 + rnd() * 0.6);
    const mx = W * 0.86, my = H * 0.5, r = U * 0.13;
    for (let i = 4; i >= 1; i--) circle(ctx, mx, my, r * (1 + i * 0.3), "#C9D8FF", 0.06);
    circle(ctx, mx, my, r, "#F4EBC4", 1);
    circle(ctx, mx + r * 0.45, my - r * 0.3, r * 0.85, "#14284C", 1); // 月牙
  }
  if (scene === "cloudy" || scene === "cloudy_night") {
    const night = scene === "cloudy_night";
    if (!night) circle(ctx, W * 0.86, H * 0.5, U * 0.12, "#FFE9A0", 0.8);
    cornerCloud(ctx, W, H, "tr", 0.2, night ? "#7D8BA0" : "#FFFFFF", night ? 0.55 : 0.7, 0.04, 0.1);
    cornerCloud(ctx, W, H, "tl", 0.15, night ? "#6A778B" : "#F2F6FA", night ? 0.5 : 0.6, 0.04, 0.05);
    cornerCloud(ctx, W, H, "bl", 0.22, night ? "#5E6B7F" : "#FFFFFF", night ? 0.45 : 0.45, 0.03, 0.02);
  }
  if (scene === "rain" || scene === "rain_night" || scene === "thunder") {
    const dark = scene !== "rain";
    cornerCloud(ctx, W, H, "tl", 0.24, dark ? "#3B4558" : "#5A6E82", 0.9, 0.03, 0.0);
    cornerCloud(ctx, W, H, "tr", 0.25, dark ? "#323B4C" : "#526679", 0.9, 0.02, -0.02);
    cornerCloud(ctx, W, H, "tr", 0.18, dark ? "#3B4558" : "#5A6E82", 0.9, -0.03, 0.1);
    if (scene === "thunder") {
      const bx = W * 0.78, by = H * 0.2, s = U * 0.5;
      const pts = [[0, 0], [-0.18, 0.42], [-0.04, 0.42], [-0.16, 0.85], [0.2, 0.32], [0.05, 0.32], [0.14, 0]];
      const p = new Path();
      p.move(new Point(bx + pts[0][0] * s, by + pts[0][1] * s));
      for (let i = 1; i < pts.length; i++) p.addLine(new Point(bx + pts[i][0] * s, by + pts[i][1] * s));
      p.closeSubpath();
      for (let i = 3; i >= 1; i--) circle(ctx, bx, by + s * 0.4, s * 0.25 * i, "#FFF3B0", 0.05);
      ctx.addPath(p); ctx.setFillColor(new Color("#FFE45C", 0.95)); ctx.fillPath();
    }
    const drops = scene === "thunder" ? 70 : 110;
    ctx.setLineWidth(Math.max(1.2, U * 0.008));
    for (let i = 0; i < drops; i++) {
      const x = rnd() * (W + 40) - 20, y = H * 0.12 + rnd() * H * 0.95, len = U * (0.05 + rnd() * 0.06);
      const p = new Path();
      p.move(new Point(x, y));
      p.addLine(new Point(x - len * 0.25, y + len));
      ctx.addPath(p);
      ctx.setStrokeColor(new Color("#D6E6F5", 0.25 + rnd() * 0.35));
      ctx.strokePath();
    }
  }
  if (scene === "snow") {
    cornerCloud(ctx, W, H, "tl", 0.22, "#EEF3F8", 0.6, 0.03, 0.0);
    cornerCloud(ctx, W, H, "tr", 0.25, "#EEF3F8", 0.6, 0.02, 0.0);
    for (let i = 0; i < 80; i++) circle(ctx, rnd() * W, rnd() * H, U * (0.008 + rnd() * 0.017), "#FFFFFF", 0.55 + rnd() * 0.45);
  }
  if (scene === "fog") {
    for (let i = 0; i < 7; i++) {
      const y = H * (0.08 + i * 0.14) + rnd() * H * 0.04, x = -W * 0.1 + rnd() * W * 0.3;
      ctx.setFillColor(new Color("#FFFFFF", 0.18 + rnd() * 0.12));
      ctx.fillRect(new Rect(x, y, W * (0.6 + rnd() * 0.5), U * 0.06));
    }
  }
  // 上緣淡淡的陰影，讓左上溫度、右上地名在白雲上也看得清楚（一層層從頂端往下疊，漸層平滑沒有接縫）
  { const N = 30, top = H * 0.34, a = 0.0118;
    ctx.setFillColor(new Color("#000000", a));
    for (let i = 0; i < N; i++) ctx.fillRect(new Rect(0, 0, W, top * (1 - i / N))); }
  // 淺色背景加一層暗化，讓白字清楚
  if (["clear", "cloudy", "snow", "fog"].includes(scene)) {
    ctx.setFillColor(new Color("#000000", 0.14));
    ctx.fillRect(new Rect(0, 0, W, H));
  }
}

const FAMILY_SIZE = { small: [170, 170], medium: [364, 170], large: [364, 382], extraLarge: [780, 382] };
const FONT_SIZE = {               // 中文 / 英文 / 日文 / 假名
  small: [27, 18, 24, 14],
  medium: [32, 22, 28, 16],
  large: [44, 30, 40, 22],
  extraLarge: [50, 34, 44, 24],
};
// 左上溫度 / 右上地名的字級：[目前溫度, 高低溫, 地名]
const CORNER_FONT = { small: [14, 9, 11], medium: [17, 11, 13], large: [22, 13, 16], extraLarge: [22, 13, 16] };
// 右下角「‹ ›」按鈕：每顆的寬、高、字級（中型塞在最後一行右側，大型放在最底部一列）
const NAV_BTN = { w: 40, h: 30, font: 22 };
// ==== SCENE END ====

function sceneImage(family, scene) {
  const [W, H] = FAMILY_SIZE[family] || FAMILY_SIZE.medium;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = true;
  ctx.respectScreenScale = true;
  drawScene(ctx, W, H, scene, hashStr(todayKey() + scene));
  return ctx.getImage();
}

// ================== 組小工具 ==================
function actionUrl(action, level) {
  return `scriptable:///run/${encodeURIComponent(Script.name())}?action=${action}&level=${encodeURIComponent(level)}`;
}

// 在 stack 裡放「‹」「›」兩顆按鈕（各自帶 url，點了會打開 Scriptable 的單字卡）
function addNavButtons(stack, level) {
  for (const [label, action] of [["‹", "prev"], ["›", "next"]]) {
    const b = stack.addStack();
    b.size = new Size(NAV_BTN.w, NAV_BTN.h);
    b.centerAlignContent();
    b.url = actionUrl(action, level);
    const t = b.addText(label);
    t.font = Font.systemFont(NAV_BTN.font);
    t.textColor = new Color("#FFFFFF", 0.85);
    t.shadowColor = new Color("#000000", 0.45);
    t.shadowRadius = 3;
    t.shadowOffset = new Point(0, 1);
  }
}

function addLine(w, text, font, alpha) {
  const t = w.addText(text);
  t.font = font;
  t.textColor = new Color("#FFFFFF", alpha);
  t.centerAlignText();
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.5;
  t.shadowColor = new Color("#000000", 0.45);
  t.shadowRadius = 3;
  t.shadowOffset = new Point(0, 1);
  return t;
}

function styleCorner(t, size, alpha, bold) {
  t.font = bold ? Font.semiboldSystemFont(size) : Font.mediumSystemFont(size);
  t.textColor = new Color("#FFFFFF", alpha);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  t.shadowColor = new Color("#000000", 0.55);
  t.shadowRadius = 3;
  t.shadowOffset = new Point(0, 1);
}

// 左上：目前溫度＋今日高低溫（給 width 時寬度固定，讓中間的字保持置中）
function addTempBlock(parent, wx, fam, width) {
  const [ft, fh] = CORNER_FONT[fam];
  const box = parent.addStack();
  box.layoutVertically();
  if (width) box.size = new Size(width, 0);
  if (wx.temp != null) {
    const r = box.addStack(); styleCorner(r.addText(`${wx.temp}°`), ft, 1, true); r.addSpacer();
  }
  if (wx.hi != null && wx.lo != null) {
    const r = box.addStack(); styleCorner(r.addText(`${wx.hi}° / ${wx.lo}°`), fh, 0.9, false); r.addSpacer();
  }
  return box;
}

// 右上：📍區名
function addPlaceBlock(parent, wx, fam, width) {
  const box = parent.addStack();
  box.layoutHorizontally();
  if (width) box.size = new Size(width, 0);
  box.addSpacer();
  if (wx.place) styleCorner(box.addText("📍" + wx.place), CORNER_FONT[fam][2], 1, true);
  return box;
}

// ---- 鎖定畫面（單色）----
const LOCK_SYMBOL = {
  clear: "sun.max.fill", clear_night: "moon.stars.fill",
  cloudy: "cloud.sun.fill", cloudy_night: "cloud.moon.fill",
  rain: "cloud.rain.fill", rain_night: "cloud.moon.rain.fill",
  thunder: "cloud.bolt.rain.fill", snow: "cloud.snow.fill", fog: "cloud.fog.fill",
};
function lockText(stack, str, font, opacity = 1) {
  const t = stack.addText(str);
  t.font = font; t.lineLimit = 1; t.minimumScaleFactor = 0.5;
  t.textColor = new Color("#ffffff", opacity);
  return t;
}
// 鎖定畫面字體大小：[中文, 英文, 日文, 圖示, 溫度, 高低溫, 右欄寬]
const LOCK_SIZES = {
  "小": [17, 14, 12, 18, 15, 10, 44],
  "中": [23, 17, 14, 22, 19, 12, 50],
  "大": [27, 19, 15, 24, 21, 13, 54],
};
const DEFAULT_LOCK_SIZE = "中";
function lockSize() { const s = readJSON(SETTINGS_FILE, {}); return LOCK_SIZES[s.lockSize] ? s.lockSize : DEFAULT_LOCK_SIZE; }

function buildLockWidget(w, word, wx, family) {
  const [fz, fe, fj, fi, ft, fh, rw] = LOCK_SIZES[lockSize()];
  const jaLine = word.kana && word.kana !== word.ja ? `${word.ja}・${word.kana}` : word.ja;
  if (family === "accessoryInline") {       // 時間上方那一行：只能一行字
    lockText(w, `${word.zh} ${word.en}`, Font.systemFont(14));
    return w;
  }
  if (family === "accessoryCircular") {     // 圓形：中文＋溫度
    w.addAccessoryWidgetBackground = true;
    const c = w.addStack(); c.layoutVertically(); c.centerAlignContent();
    lockText(c, word.zh, Font.heavySystemFont(16));
    if (wx.temp != null) lockText(c, `${Math.round(wx.temp)}°`, Font.boldSystemFont(12), 0.85);
    return w;
  }
  // accessoryRectangular：左三行單字，右側天氣圖示＋溫度＋高低溫
  w.setPadding(0, 2, 0, 0);
  const row = w.addStack(); row.layoutHorizontally(); row.centerAlignContent();
  const left = row.addStack(); left.layoutVertically();
  lockText(left, word.zh, Font.heavySystemFont(fz));
  lockText(left, word.en, Font.systemFont(fe));
  lockText(left, jaLine, Font.systemFont(fj), 0.85);
  row.addSpacer();
  const right = row.addStack(); right.layoutVertically(); right.centerAlignContent();
  right.size = new Size(rw, 0);
  const sym = SFSymbol.named(LOCK_SYMBOL[wx.scene] || "cloud.fill");
  if (sym) {
    const ir = right.addStack(); ir.addSpacer();
    const img = ir.addImage(sym.image); img.imageSize = new Size(fi, fi); img.tintColor = Color.white();
    ir.addSpacer();
  }
  if (wx.temp != null) {
    const tr = right.addStack(); tr.addSpacer(); lockText(tr, `${Math.round(wx.temp)}°`, Font.boldSystemFont(ft)); tr.addSpacer();
  }
  if (wx.hi != null && wx.lo != null) {
    const hr = right.addStack(); hr.addSpacer(); lockText(hr, `${Math.round(wx.hi)}°/${Math.round(wx.lo)}°`, Font.systemFont(fh), 0.85); hr.addSpacer();
  }
  return w;
}

// wx：天氣物件 { scene, temp, hi, lo, place }，或只給場景名稱字串（預覽背景用）
function buildWidget(word, wx, family, level = DEFAULT_LEVEL) {
  if (typeof wx === "string") wx = { scene: wx, temp: null, hi: null, lo: null, place: "" };
  const scene = wx.scene;
  const w = new ListWidget();
  const isAccessory = family && family.startsWith("accessory");
  w.url = actionUrl("card", level);   // 點整塊：打開單字卡（small 只能整塊一個 url）

  // 半夜過後換字；天氣每 30 分鐘更新（鎖定畫面和桌面小工具共用同一個時間）
  const next = new Date(Date.now() + WEATHER_CACHE_MIN * 60000);
  const midnight = new Date(); midnight.setHours(24, 0, 30, 0);
  w.refreshAfterDate = next < midnight ? next : midnight;

  if (isAccessory) return buildLockWidget(w, word, wx, family);   // 鎖定畫面：單色文字

  const fam = FONT_SIZE[family] ? family : "medium";
  const [fz, fe, fj, fk] = FONT_SIZE[fam];
  w.backgroundImage = sceneImage(fam, scene);
  w.setPadding(fam === "medium" ? 6 : 10, 12, fam === "medium" ? 6 : 10, 12);

  // small：沒有按鈕。medium：按鈕塞在最後一行的右側（中型高度很緊，不另外佔一列）。
  // large / extraLarge：按鈕放在最底部右下角。
  // 溫度 / 地名：medium 放在中文那一列的左右兩側（不佔高度）；small / large 放在最上面一列。
  const cornerRow = fam === "large" || fam === "extraLarge";
  const zhFont = Font.heavyRoundedSystemFont ? Font.heavyRoundedSystemFont(fz) : Font.heavySystemFont(fz);
  if (fam !== "medium") {
    const top = w.addStack();
    top.layoutHorizontally();
    top.topAlignContent();
    addTempBlock(top, wx, fam);
    top.addSpacer();
    addPlaceBlock(top, wx, fam);
  }
  w.addSpacer();
  if (fam === "medium") {
    const row = w.addStack();
    row.layoutHorizontally();
    row.topAlignContent();
    addTempBlock(row, wx, fam, 80);
    row.addSpacer();
    addLine(row, word.zh, zhFont, 1);
    row.addSpacer();
    addPlaceBlock(row, wx, fam, 80);
  } else {
    addLine(w, word.zh, zhFont, 1);
  }
  w.addSpacer(fam === "small" ? 1 : 3);
  addLine(w, word.en, Font.mediumRoundedSystemFont ? Font.mediumRoundedSystemFont(fe) : Font.mediumSystemFont(fe), 0.95);
  w.addSpacer(fam === "small" ? 4 : 8);
  const hasKana = word.kana && word.kana !== word.ja;
  // 最後一行（有假名是假名，否則是日文）：medium 時放進一個橫列，左邊留和按鈕一樣寬的空白，文字才會真的置中
  const addLast = (text, font, alpha) => {
    if (fam !== "medium") { addLine(w, text, font, alpha); return; }
    const row = w.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    row.addSpacer(NAV_BTN.w * 2);
    row.addSpacer();
    addLine(row, text, font, alpha);
    row.addSpacer();
    addNavButtons(row, level);
  };
  if (hasKana) {
    addLine(w, word.ja, Font.boldSystemFont(fj), 1);
    w.addSpacer(1);
    addLast(word.kana, Font.systemFont(fk), 0.85);
  } else {
    addLast(word.ja, Font.boldSystemFont(fj), 1);
  }
  w.addSpacer();
  if (cornerRow) {
    const row = w.addStack();
    row.layoutHorizontally();
    row.addSpacer();
    addNavButtons(row, level);
  }
  return w;
}

// ================== App 內選單 ==================
async function askApiKey() {
  const a = new Alert();
  a.title = "設定 Gemini API Key";
  a.message = "到 aistudio.google.com 取得免費 API Key 後貼上。Key 只會存在這支 iPhone 的鑰匙圈裡。";
  a.addSecureTextField("貼上 API Key", "");
  a.addAction("儲存");
  a.addCancelAction("取消");
  if ((await a.presentAlert()) === -1) return false;
  const v = a.textFieldValue(0).trim();
  if (!v) return false;
  Keychain.set(KEYCHAIN_KEY, v);
  return true;
}

async function pick(title, options) {
  const a = new Alert();
  a.title = title;
  options.forEach(o => a.addAction(o));
  a.addCancelAction("取消");
  return await a.presentSheet();
}

async function present(w, family) {
  if (family === "small") await w.presentSmall();
  else if (family === "large") await w.presentLarge();
  else if (family === "accessoryRectangular") {
    if (typeof w.presentAccessoryRectangular === "function") await w.presentAccessoryRectangular();
    else await showMessage("無法預覽", "這個版本的 Scriptable 不支援鎖定畫面預覽，請直接加到鎖定畫面看。");
  }
  else await w.presentMedium();
}

async function showMessage(title, message) {
  const a = new Alert(); a.title = title; a.message = message || ""; a.addAction("好"); await a.present();
}

function updateMessage(r) {
  if (r.status === "updated") return ["已更新到 v" + r.version, "請關掉這個畫面，再點一次「每日一單字」就是新版。桌面小工具也會在下次重新整理時換成新版。"];
  if (r.status === "latest") return ["已經是最新版", "目前版本 v" + SCRIPT_VERSION];
  return ["檢查更新失敗", (r.message || "") + "\n請確認網路後再試一次。"];
}

// ================== 發音（iPhone 內建語音）==================
// 用隱藏的 WebView 呼叫 speechSynthesis，可以指定語言與速度；不行就退回 Scriptable 的 Speech.speak
let _ttsView = null;
async function speak(text, lang, rate) {
  text = String(text || "").trim();
  if (!text) return;
  try {
    if (!_ttsView) { _ttsView = new WebView(); await _ttsView.loadHTML("<html><body></body></html>"); }
    const js = `(function(){
      try {
        var s = window.speechSynthesis;
        if (!s) { completion("no"); return; }
        s.cancel();
        var u = new SpeechSynthesisUtterance(${JSON.stringify(text)});
        u.lang = ${JSON.stringify(lang)}; u.rate = ${Number(rate) || 1};
        var pref = ${JSON.stringify(lang.slice(0, 2))};
        var full = ${JSON.stringify(lang)}.toLowerCase();
        // 排除 iOS 內建的特效聲音（Albert、Bad News…）與 Eloquence 聲音（Eddy、Flo…）：
        // 英文語音原本分數全是 0，排序後第一個常是沙啞的 Albert，所以要先剔除
        var BAD = ["albert","bad news","bahh","bells","boing","bubbles","cellos","good news","jester","organ","superstar","trinoids","whisper","wobble","zarvox","fred","junior","ralph","kathy","eddy","flo","grandma","grandpa","reed","rocko","sandy","shelley"];
        function isBad(v) {
          var id = ((v.voiceURI || "") + " " + (v.name || "")).toLowerCase();
          if (id.indexOf("speech.synthesis") >= 0 || id.indexOf("eloquence") >= 0) return true;
          return BAD.indexOf((v.name || "").toLowerCase().trim()) >= 0;
        }
        function score(v) {
          var id = ((v.voiceURI || "") + " " + (v.name || "")).toLowerCase();
          var sc = 0;
          // 地區完全相符（例如 en-US）加分，其次系統預設語音加分
          if (String(v.lang || "").toLowerCase().replace("_","-") === full) sc += 8;
          if (v.default) sc += 3;
          if (id.indexOf("premium") >= 0 || id.indexOf("高品質") >= 0) sc += 30;
          if (id.indexOf("enhanced") >= 0 || id.indexOf("加強") >= 0) sc += 20;
          if (id.indexOf("siri") >= 0) sc += 5;
          if (/kyoko|o-ren|samantha|ava|zoe|evan|nathan|nicky|allison|susan|tom|karen|daniel|serena|moira|tessa|hattori|otoya/.test(id)) sc += 2;
          if (id.indexOf("compact") >= 0) sc -= 10;
          return sc;
        }
        function pick() {
          var vs = s.getVoices().filter(function(v){ return v.lang && v.lang.replace("_","-").indexOf(pref) === 0; });
          // 剔除特效聲音；若全被剔除就回傳 null，只靠 u.lang 讓系統用該語言的預設語音
          vs = vs.filter(function(v){ return !isBad(v); });
          vs.sort(function(a, b){ return score(b) - score(a); });
          return vs[0] || null;
        }
        function go() { var v = pick(); if (v) { u.voice = v; u.lang = v.lang; } s.speak(u); }
        var done = false; var fin = function(r){ if (!done) { done = true; completion(r); } };
        u.onend = function(){ fin("ok"); }; u.onerror = function(e){ fin("err:" + (e && e.error)); };
        if (s.getVoices().length) go();
        else { var started = false; var once = function(){ if (!started) { started = true; go(); } };
          s.onvoiceschanged = once; setTimeout(once, 800); }
        setTimeout(function(){ fin("timeout"); }, 30000);
      } catch (e) { completion("err:" + e.message); }
    })();`;
    const r = await _ttsView.evaluateJavaScript(js, true);
    // 連按時前一句會被 cancel（interrupted／canceled），不要再退回 Speech.speak 重唸一次
    if (r === "ok" || r === "timeout" || /interrupted|canceled/.test(String(r))) return;
    console.warn("WebView 發音失敗：" + r);
  } catch (e) { console.warn("WebView 發音錯誤：" + e.message); }
  try { await Speech.speak(text); } catch (e) { console.warn("Speech 發音錯誤：" + e.message); }
}
// 日文唸原句（含漢字）：語音靠漢字查出每個詞的高低音，全平假名會唸得像機器人；原句空白才用讀音
function jaSpeechText(rec) {
  const j = String(rec.ja || "").trim();
  return j || String(rec.kana || "").trim();
}

// ================== 單字卡（UITable 全螢幕）==================
// action：prev / next / card（從小工具的按鈕或點擊進來）；也可以從單字庫列表進來（action = "card"）
async function showCard(level, action) {
  const table = new UITable();
  table.showSeparators = false;
  let rec = null, idx = 0, total = 0, notice = "", busyMsg = "載入中…", busy = true;

  async function refreshState() {
    const db = await loadDB();
    const list = levelList(db, level);
    rec = currentRec(db, level, readNav());
    idx = rec ? list.indexOf(rec) : 0;
    total = list.length;
  }

  function textRow(text, size, bold, color, height) {
    const row = new UITableRow();
    row.height = height;
    row.dismissOnSelect = false;
    const c = row.addText(text);
    c.centerAligned();
    c.titleFont = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
    if (color) c.titleColor = color;
    table.addRow(row);
  }

  function render() {
    table.removeAllRows();
    textRow(rec ? `${level} ・ ${rec.date} ・ 第 ${idx + 1} / 共 ${total} 個` : level, 14, false, Color.gray(), 44);
    if (busy) {
      textRow(busyMsg, 24, true, Color.gray(), 120);
    } else if (rec) {
      textRow(rec.zh, 44, true, null, 84);
      textRow(rec.en, 30, false, null, 56);
      textRow(rec.ja, 36, true, null, 64);
      if (rec.kana && rec.kana !== rec.ja) textRow(rec.kana, 22, false, Color.gray(), 44);
      if (rec.source === "backup") textRow("（備用單字）", 13, false, Color.gray(), 28);
    }
    if (notice) textRow(notice, 15, true, Color.orange(), 80);   // 高一點，長訊息可以換行

    // 發音按鈕列：日文、慢速、英文
    if (!busy && rec) {
      const pr = new UITableRow();
      pr.height = 56;
      pr.dismissOnSelect = false;
      const mkp = (title, fn) => {
        const c = UITableCell.button(title);
        c.centerAligned();
        c.widthWeight = 1;
        c.titleColor = Color.blue();
        c.titleFont = Font.systemFont(17);
        c.onTap = () => { try { fn().catch(() => {}); } catch (e) {} };
        pr.addCell(c);
      };
      mkp("🔊 日文", () => speak(jaSpeechText(rec), "ja-JP", 1.0));
      mkp("🐢 慢速", () => speak(jaSpeechText(rec), "ja-JP", 0.6));
      mkp("🔊 英文", () => speak(rec.en, "en-US", 1.0));
      table.addRow(pr);
    }

    const br = new UITableRow();
    br.height = 64;
    br.dismissOnSelect = false;
    const mk = (title, fn) => {
      const c = UITableCell.button(title);
      c.centerAligned();
      c.widthWeight = 1;
      c.titleColor = Color.blue();
      c.onTap = fn;
      br.addCell(c);
    };
    mk("‹ 上一個", () => step("prev"));
    mk("下一個 ›", () => step("next"));
    table.addRow(br);

    // 關閉：UITable 只能靠「點選 dismissOnSelect 的列」從程式關掉
    const cr = new UITableRow();
    cr.height = 56;
    cr.dismissOnSelect = true;
    const cc = cr.addText("關閉");
    cc.centerAligned();
    cc.titleColor = Color.gray();
    cr.onSelect = () => {};
    table.addRow(cr);
    table.reload();
  }

  async function step(dir) {
    if (busy) return;
    busy = true; notice = "";
    busyMsg = "產生中…";
    try {
      // 只有「下一個」且已經在最後一個時才會等比較久，其他情況瞬間完成
      const db = await loadDB();
      const list = levelList(db, level);
      const cur = currentRec(db, level, readNav());
      if (dir === "next" && cur && list.indexOf(cur) === list.length - 1) render();   // 先顯示「產生中…」
      const r = await navigate(level, dir);
      notice = r.notice || "";
    } catch (e) { notice = "發生錯誤：" + e.message; }
    await refreshState();
    busy = false;
    render();
  }

  render();                                   // 先畫「載入中…」
  const shown = table.present(true);          // 不等它，下面繼續做事
  try {
    await getWord(level);                     // 確保今天的字存在（通常小工具已經先做好了）
    await refreshState();
    busy = false;
    render();
    if (action === "prev" || action === "next") await step(action);
  } catch (e) {
    busy = false; notice = "發生錯誤：" + e.message; render();
  }
  await shown;
}

// ================== 單字庫（複習）==================
async function showLibrary() {
  while (true) {
    const db = await loadDB();
    const table = new UITable();
    table.showSeparators = true;
    let picked = null;
    if (!db.length) {
      const row = new UITableRow(); row.addText("單字庫還是空的"); table.addRow(row);
    }
    for (const lv of Object.keys(LEVELS)) {
      const list = levelList(db, lv).reverse();          // 最新在上
      if (!list.length) continue;
      const head = new UITableRow();
      head.isHeader = true;
      head.backgroundColor = Color.dynamic(new Color("#E5E5EA"), new Color("#2C2C2E"));
      head.addText(`${lv}（${list.length} 個）`);
      table.addRow(head);
      for (const r of list) {
        const row = new UITableRow();
        row.height = 56;
        const kana = r.kana && r.kana !== r.ja ? `（${r.kana}）` : "";
        const c = row.addText(`${r.zh}  ${r.en}  ${r.ja}${kana}`, r.date + (r.source === "backup" ? "　備用單字" : ""));
        c.titleFont = Font.systemFont(17);
        c.subtitleFont = Font.systemFont(12);
        c.subtitleColor = Color.gray();
        row.onSelect = () => { picked = r; };
        table.addRow(row);
      }
    }
    await table.present(true);
    if (!picked) return;
    setNav(readNav(), picked.level, picked);               // 之後按上下一個，從這裡繼續
    await showCard(picked.level, "card");                  // 看完卡片關掉，會回到列表
  }
}

// ================== 等級 ==================
// 決定順序：小工具 Parameter → 腳本名稱（例如「每日一單字-中級」）→ App 選單設定的等級 → 初級
const SETTINGS_FILE = fm.joinPath(DIR, "settings.json");
const LEVEL_SCRIPT_BASE = "每日一單字";

function levelFromName() {
  const n = Script.name();
  return Object.keys(LEVELS).find(lv => n.includes(lv)) || "";
}
function settingLevel() {
  const s = readJSON(SETTINGS_FILE, {});
  return LEVELS[s.level] ? s.level : DEFAULT_LEVEL;
}
function resolveLevel(param) {
  if (param && String(param).trim()) return normalizeLevel(param);
  return levelFromName() || settingLevel();
}

async function chooseLevelSetting() {
  const lv = Object.keys(LEVELS);
  const cur = settingLevel();
  const j = await pick(`設定等級（目前：${cur}）`, lv.map(l => l === cur ? `${l}　✓` : l));
  if (j === -1) return;
  writeJSON(SETTINGS_FILE, { ...readJSON(SETTINGS_FILE, {}), level: lv[j] });
  let msg = `這支手機的小工具會顯示「${lv[j]}」單字。\n（Parameter 有填等級、或選了「每日一單字-○級」腳本的小工具，以那邊為準。）\n桌面小工具會在下次重新整理時換過來。`;
  if (levelFromName()) msg += `\n\n注意：你現在開的是「${Script.name()}」，這支腳本固定是 ${levelFromName()}。`;
  await showMessage("已設定等級", msg);
}

async function chooseLockSize() {
  const sz = Object.keys(LOCK_SIZES);
  const cur = lockSize();
  const j = await pick(`鎖定畫面字體（目前：${cur}）`, sz.map(s => s === cur ? `${s}　✓` : s));
  if (j === -1) return;
  writeJSON(SETTINGS_FILE, { ...readJSON(SETTINGS_FILE, {}), lockSize: sz[j] });
  await showMessage("已設定鎖定畫面字體", `鎖定畫面字體改為「${sz[j]}」。\n可以點「預覽（鎖定畫面）」看看，鎖定畫面會在下次重新整理時換過來。`);
}

// 把自己複製成「每日一單字-初級 / 中級 / 進階」三個腳本，編輯小工具時可以從 Script 下拉選單選等級
async function createLevelScripts() {
  const path = module.filename;
  const isCloud = path.includes("Mobile Documents");
  const sfm = isCloud ? FileManager.iCloud() : FileManager.local();
  if (isCloud && !sfm.isFileDownloaded(path)) await sfm.downloadFileFromiCloud(path);
  const code = sfm.readString(path);
  const dir = path.substring(0, path.lastIndexOf("/"));
  const made = [];
  for (const lv of Object.keys(LEVELS)) {
    const name = `${LEVEL_SCRIPT_BASE}-${lv}`;
    sfm.writeString(sfm.joinPath(dir, name + ".js"), code);
    made.push(name);
  }
  await showMessage("已建立三個等級的腳本",
    made.join("\n") + "\n\n用法：長按桌面小工具 →「編輯小工具」→ Script 選上面其中一個，Parameter 留空白。\n這三個腳本都會自動更新，不用另外處理。");
}

// ================== App 內選單 ==================
async function runInApp() {
  if (!Keychain.contains(KEYCHAIN_KEY)) await askApiKey();
  const auto = await checkUpdate();
  if (auto.status === "updated") { const [t, m] = updateMessage(auto); await showMessage(t, m); return; }

  const level = resolveLevel("");
  const items = [
    ["預覽（中型）", async () => present(buildWidget(await getWord(level), await getWeather(), "medium", level), "medium")],
    ["預覽（小型）", async () => present(buildWidget(await getWord(level), await getWeather(), "small", level), "small")],
    ["預覽（大型）", async () => present(buildWidget(await getWord(level), await getWeather(), "large", level), "large")],
    ["預覽（鎖定畫面）", async () => present(buildWidget(await getWord(level), await getWeather(), "accessoryRectangular", level), "accessoryRectangular")],
    [`設定等級（目前：${level}）`, chooseLevelSetting],
    [`鎖定畫面字體（目前：${lockSize()}）`, chooseLockSize],
    ["建立三個等級的腳本", createLevelScripts],
    ["預覽各種天氣背景", async () => {
      const keys = Object.keys(SCENES);
      const j = await pick("選擇天氣背景", keys.map(k => SCENES[k].label));
      if (j === -1) return;
      await present(buildWidget(await getWord(level), { ...(await getWeather()), scene: keys[j] }, "medium", level), "medium");
    }],
    ["單字庫（複習）", showLibrary],
    ["重新產生今日單字", async () => {
      const lv = Object.keys(LEVELS);
      const j = await pick("重新產生哪個等級？", lv);
      if (j === -1) return;
      await present(buildWidget(await getWord(lv[j], true), await getWeather(), "medium", lv[j]), "medium");
    }],
    ["設定 / 更換 API Key", askApiKey],
    [`檢查更新（目前 v${SCRIPT_VERSION}）`, async () => { const [t, m] = updateMessage(await checkUpdate(true)); await showMessage(t, m); }],
    ["測試 Gemini 連線", async () => showMessage("Gemini 連線測試", await testGemini())],
  ];
  const i = await pick(`英文日文每日一單字（${level}）`, items.map(x => x[0]));
  if (i === -1) return;
  await items[i][1]();
}

// ================== 主程式 ==================
const query = args.queryParameters || {};
if (config.runsInWidget) {
  const level = resolveLevel(args.widgetParameter);
  const family = config.widgetFamily || "medium";
  // 單字和天氣各自保護：失敗就用備用字／中性天氣，確保 Script.setWidget 一定會被呼叫
  // 單字和天氣同時抓（比較快），各自接住錯誤
  let [word, wx] = await Promise.all([
    widgetWord(level).catch(e => { console.warn("取得單字失敗：" + e.message); return null; }),
    getWeather().catch(e => {
      console.warn("取得天氣失敗：" + e.message);
      const h = new Date().getHours();
      return { scene: (h >= 6 && h < 18) ? "clear" : "clear_night", temp: null, hi: null, lo: null, place: "" };
    }),
  ]);
  if (!word) {
    try { word = pickBackup(level, await loadDB()) || backupWord(level); }
    catch (e) { word = backupWord(level); }
  }
  Script.setWidget(buildWidget(word, wx, family, level));
  try { await checkUpdate(); }     // 每天一次，新版在下次重新整理時生效
  catch (e) { console.warn("檢查更新發生錯誤：" + e.message); }
} else if (["prev", "next", "card"].includes(query.action)) {
  await showCard(query.level ? normalizeLevel(query.level) : resolveLevel(""), query.action);   // 從小工具的按鈕進來
} else {
  await runInApp();
}
Script.complete();
