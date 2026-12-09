// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: book-open;

const SCRIPT_VERSION = "1.1.0";

/*
 * 英文日文每日一單字
 * --------------------------------------------
 * 顯示：中文 / English / 日文 / ひらがな
 * 背景：依「今日所在地天氣」自動切換（晴、夜晴、多雲、雨、雪、雷雨、霧）
 * 單字：Google AI Studio（Gemini API 免費額度），每天每等級只呼叫一次
 * 等級：長按小工具 → 編輯小工具 → Parameter 輸入「初級 / 中級 / 進階」（空白 = 初級）
 * API Key：第一次在 Scriptable 裡執行時會跳出輸入框，存在 iPhone 鑰匙圈（Keychain）
 * 更新：每天自動檢查 GitHub，有新版會自己換掉這支腳本（下次執行生效）
 */

// ================== 設定 ==================
const UPDATE_URL = "https://raw.githubusercontent.com/spikeapple/iPhone-DailyWord/main/DailyWord.js";
const UPDATE_CHECK_HOURS = 24;
const KEYCHAIN_KEY = "dailyword_gemini_api_key";
// 依序嘗試的模型，第一個失敗會換下一個
const GEMINI_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"];
const WEATHER_CACHE_MIN = 30;     // 天氣快取分鐘數
const RETRY_GEMINI_MIN = 30;      // 用備用單字時，多久後再試一次 Gemini
const HISTORY_MAX = 365;          // 記住多少個出過的字，避免重複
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
const CACHE_FILE = fm.joinPath(DIR, "word_cache.json");
const HISTORY_FILE = fm.joinPath(DIR, "history.json");
const WEATHER_FILE = fm.joinPath(DIR, "weather_cache.json");

function readJSON(path, fallback) {
  try { return fm.fileExists(path) ? JSON.parse(fm.readString(path)) : fallback; } catch (e) { return fallback; }
}
function writeJSON(path, obj) { fm.writeString(path, JSON.stringify(obj)); }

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

function cleanWord(w) {
  const t = v => String(v || "").trim();
  let en = t(w.en);
  if (en) en = en.charAt(0).toUpperCase() + en.slice(1);
  return { zh: t(w.zh), en, ja: t(w.ja), kana: t(w.kana) };
}

// ================== Gemini ==================
async function askGemini(level, history) {
  const key = Keychain.contains(KEYCHAIN_KEY) ? Keychain.get(KEYCHAIN_KEY) : "";
  if (!key) throw new Error("尚未設定 API Key");
  const date = todayKey();
  const theme = THEMES[hashStr(date + level) % THEMES.length];
  const avoid = history.slice(-HISTORY_MAX).join(", ");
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

  let lastErr = null;
  for (const model of GEMINI_MODELS) {
    try {
      const req = new Request(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`);
      req.method = "POST";
      req.timeoutInterval = 20;
      req.headers = { "Content-Type": "application/json", "x-goog-api-key": key };
      req.body = JSON.stringify(body);
      const res = await req.loadJSON();
      if (res.error) throw new Error(`${model}: ${res.error.message}`);
      const text = res.candidates[0].content.parts.map(p => p.text || "").join("");
      const w = cleanWord(JSON.parse(text));
      if (!w.zh || !w.en || !w.ja) throw new Error(`${model}: 回傳欄位不完整`);
      return w;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Gemini 失敗");
}

function backupWord(level) {
  const list = BACKUP[level];
  const r = list[hashStr(todayKey()) % list.length];
  return { zh: r[0], en: r[1], ja: r[2], kana: r[3] };
}

async function getWord(level, force = false) {
  const cache = readJSON(CACHE_FILE, {});
  const today = todayKey();
  const c = cache[level];
  const now = Date.now();
  if (!force && c && c.date === today) {
    if (c.source === "gemini") return c.word;
    if (c.lastTry && now - c.lastTry < RETRY_GEMINI_MIN * 60000) return c.word;
  }
  const history = readJSON(HISTORY_FILE, []);
  let word, source;
  try {
    word = await askGemini(level, history);
    source = "gemini";
    history.push(word.en);
    writeJSON(HISTORY_FILE, history.slice(-HISTORY_MAX));
  } catch (e) {
    console.warn("Gemini 失敗，改用備用單字：" + e.message);
    word = (c && c.date === today) ? c.word : backupWord(level);
    source = "backup";
  }
  cache[level] = { date: today, word, source, lastTry: now };
  writeJSON(CACHE_FILE, cache);
  return word;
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

async function getScene() {
  const saved = readJSON(WEATHER_FILE, {});
  if (saved.time && Date.now() - saved.time < WEATHER_CACHE_MIN * 60000 && saved.scene) return saved.scene;
  try {
    const { lat, lon } = await getLocation();
    const req = new Request(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=weather_code,is_day&timezone=auto`);
    req.timeoutInterval = 15;
    const res = await req.loadJSON();
    const scene = codeToScene(res.current.weather_code, res.current.is_day === 1);
    writeJSON(WEATHER_FILE, { time: Date.now(), scene, lat, lon, code: res.current.weather_code });
    return scene;
  } catch (e) {
    console.warn("天氣取得失敗：" + e.message);
    if (saved.scene) return saved.scene;
    const h = new Date().getHours();
    return (h >= 6 && h < 18) ? "clear" : "clear_night";
  }
}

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

function drawScene(ctx, W, H, scene, seed) {
  const cfg = SCENES[scene] || SCENES.clear;
  const rnd = makeRng(seed);
  fillGradient(ctx, W, H, cfg.top, cfg.bottom);
  const U = Math.min(W, H);

  if (scene === "clear") {
    const sx = W * 0.84, sy = H * 0.2, r = U * 0.16;
    for (let i = 6; i >= 1; i--) circle(ctx, sx, sy, r * (1 + i * 0.35), "#FFF6C8", 0.07);
    circle(ctx, sx, sy, r, "#FFE27A", 1);
    cloud(ctx, W * 0.18, H * 0.82, U * 0.18, "#FFFFFF", 0.35);
  }
  if (scene === "clear_night") {
    for (let i = 0; i < 55; i++) circle(ctx, rnd() * W, rnd() * H * 0.9, U * (0.004 + rnd() * 0.008), "#FFFFFF", 0.4 + rnd() * 0.6);
    const mx = W * 0.84, my = H * 0.22, r = U * 0.13;
    for (let i = 4; i >= 1; i--) circle(ctx, mx, my, r * (1 + i * 0.3), "#C9D8FF", 0.06);
    circle(ctx, mx, my, r, "#F4EBC4", 1);
    circle(ctx, mx + r * 0.45, my - r * 0.3, r * 0.85, "#14284C", 1); // 月牙
  }
  if (scene === "cloudy" || scene === "cloudy_night") {
    const night = scene === "cloudy_night";
    if (!night) circle(ctx, W * 0.8, H * 0.2, U * 0.12, "#FFE9A0", 0.8);
    cloud(ctx, W * 0.78, H * 0.28, U * 0.2, night ? "#7D8BA0" : "#FFFFFF", night ? 0.55 : 0.9);
    cloud(ctx, W * 0.2, H * 0.2, U * 0.15, night ? "#6A778B" : "#F2F6FA", night ? 0.5 : 0.75);
    cloud(ctx, W * 0.5, H * 0.92, U * 0.22, night ? "#5E6B7F" : "#FFFFFF", night ? 0.45 : 0.55);
  }
  if (scene === "rain" || scene === "rain_night" || scene === "thunder") {
    const dark = scene !== "rain";
    cloud(ctx, W * 0.2, H * 0.05, U * 0.24, dark ? "#3B4558" : "#5A6E82", 0.9);
    cloud(ctx, W * 0.65, H * 0.0, U * 0.3, dark ? "#323B4C" : "#526679", 0.9);
    cloud(ctx, W * 1.0, H * 0.08, U * 0.22, dark ? "#3B4558" : "#5A6E82", 0.9);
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
    cloud(ctx, W * 0.25, H * 0.02, U * 0.22, "#EEF3F8", 0.6);
    cloud(ctx, W * 0.8, H * 0.04, U * 0.25, "#EEF3F8", 0.6);
    for (let i = 0; i < 80; i++) circle(ctx, rnd() * W, rnd() * H, U * (0.008 + rnd() * 0.017), "#FFFFFF", 0.55 + rnd() * 0.45);
  }
  if (scene === "fog") {
    for (let i = 0; i < 7; i++) {
      const y = H * (0.08 + i * 0.14) + rnd() * H * 0.04, x = -W * 0.1 + rnd() * W * 0.3;
      ctx.setFillColor(new Color("#FFFFFF", 0.18 + rnd() * 0.12));
      ctx.fillRect(new Rect(x, y, W * (0.6 + rnd() * 0.5), U * 0.06));
    }
  }
  // 淺色背景加一層暗化，讓白字清楚
  if (["clear", "cloudy", "snow", "fog"].includes(scene)) {
    ctx.setFillColor(new Color("#000000", 0.14));
    ctx.fillRect(new Rect(0, 0, W, H));
  }
}

const FAMILY_SIZE = { small: [170, 170], medium: [364, 170], large: [364, 382], extraLarge: [780, 382] };
const FONT_SIZE = {               // 中文 / 英文 / 日文 / 假名
  small: [30, 18, 24, 14],
  medium: [36, 22, 28, 16],
  large: [50, 30, 40, 22],
  extraLarge: [56, 34, 44, 24],
};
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

function buildWidget(word, scene, family) {
  const w = new ListWidget();
  const isAccessory = family && family.startsWith("accessory");

  if (isAccessory) {               // 鎖定畫面：只放文字
    const t1 = w.addText(`${word.zh}  ${word.en}`); t1.font = Font.boldSystemFont(14); t1.lineLimit = 1; t1.minimumScaleFactor = 0.6;
    const t2 = w.addText(word.kana && word.kana !== word.ja ? `${word.ja}（${word.kana}）` : word.ja); t2.font = Font.systemFont(13); t2.lineLimit = 1; t2.minimumScaleFactor = 0.6;
    return w;
  }

  const fam = FONT_SIZE[family] ? family : "medium";
  const [fz, fe, fj, fk] = FONT_SIZE[fam];
  w.backgroundImage = sceneImage(fam, scene);
  w.setPadding(10, 12, 10, 12);

  w.addSpacer();
  addLine(w, word.zh, Font.heavyRoundedSystemFont ? Font.heavyRoundedSystemFont(fz) : Font.heavySystemFont(fz), 1);
  w.addSpacer(fam === "small" ? 1 : 3);
  addLine(w, word.en, Font.mediumRoundedSystemFont ? Font.mediumRoundedSystemFont(fe) : Font.mediumSystemFont(fe), 0.95);
  w.addSpacer(fam === "small" ? 4 : 8);
  addLine(w, word.ja, Font.boldSystemFont(fj), 1);
  if (word.kana && word.kana !== word.ja) {
    w.addSpacer(1);
    addLine(w, word.kana, Font.systemFont(fk), 0.85);
  }
  w.addSpacer();

  // 半夜過後換字；天氣每 30 分鐘更新
  const next = new Date(Date.now() + WEATHER_CACHE_MIN * 60000);
  const midnight = new Date(); midnight.setHours(24, 0, 30, 0);
  w.refreshAfterDate = next < midnight ? next : midnight;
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

async function runInApp() {
  if (!Keychain.contains(KEYCHAIN_KEY)) await askApiKey();
  const auto = await checkUpdate();
  if (auto.status === "updated") { const [t, m] = updateMessage(auto); await showMessage(t, m); return; }

  const menu = ["預覽（中型）", "預覽（小型）", "預覽（大型）", "選擇等級並預覽", "預覽各種天氣背景",
    "重新產生今日單字", "設定 / 更換 API Key", "清除出題紀錄", `檢查更新（目前 v${SCRIPT_VERSION}）`];
  const i = await pick("英文日文每日一單字", menu);
  if (i === -1) return;
  if (i <= 2) {
    const fam = ["medium", "small", "large"][i];
    await present(buildWidget(await getWord(DEFAULT_LEVEL), await getScene(), fam), fam);
  } else if (i === 3) {
    const lv = Object.keys(LEVELS);
    const j = await pick("選擇等級", lv);
    if (j === -1) return;
    await present(buildWidget(await getWord(lv[j]), await getScene(), "medium"), "medium");
  } else if (i === 4) {
    const keys = Object.keys(SCENES);
    const j = await pick("選擇天氣背景", keys.map(k => SCENES[k].label));
    if (j === -1) return;
    await present(buildWidget(await getWord(DEFAULT_LEVEL), keys[j], "medium"), "medium");
  } else if (i === 5) {
    const lv = Object.keys(LEVELS);
    const j = await pick("重新產生哪個等級？", lv);
    if (j === -1) return;
    await present(buildWidget(await getWord(lv[j], true), await getScene(), "medium"), "medium");
  } else if (i === 6) {
    await askApiKey();
  } else if (i === 7) {
    writeJSON(HISTORY_FILE, []);
    await showMessage("已清除出題紀錄");
  } else if (i === 8) {
    const [t, m] = updateMessage(await checkUpdate(true));
    await showMessage(t, m);
  }
}

// ================== 主程式 ==================
if (config.runsInWidget) {
  const level = normalizeLevel(args.widgetParameter);
  const family = config.widgetFamily || "medium";
  const [word, scene] = await Promise.all([getWord(level), getScene()]);
  Script.setWidget(buildWidget(word, scene, family));
  await checkUpdate();             // 每天一次，新版在下次重新整理時生效
} else {
  await runInApp();
}
Script.complete();
