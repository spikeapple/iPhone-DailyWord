# 英文日文每日一單字（iPhone 桌面小工具）

每天在 iPhone 桌面顯示一個生活常用單字。背景會跟著當地天氣變化，下雨天就是雨天背景。

```
雨傘
Umbrella
傘
かさ
```

![預覽](preview.png)

---

## 安裝方式（每支手機做一次，約 3 分鐘）

**1. 安裝 Scriptable**
到 App Store 搜尋「**Scriptable**」，免費下載。

**2. 貼上安裝程式**
- 打開 Scriptable，按右上角「**＋**」。
- 把下面這段全部複製貼上，再按右下角的 **▶** 執行。

```js
const URL = "https://raw.githubusercontent.com/spikeapple/iPhone-DailyWord/main/DailyWord.js";
const code = await new Request(URL + "?t=" + Date.now()).loadString();
if (!code.includes("const SCRIPT_VERSION")) throw new Error("下載失敗，請確認網路後再執行一次");
const fm = module.filename.includes("Mobile Documents") ? FileManager.iCloud() : FileManager.local();
fm.writeString(fm.joinPath(fm.documentsDirectory(), "每日一單字.js"), code);
const a = new Alert(); a.title = "安裝完成 🎉"; a.message = "回到 Scriptable 首頁，點「每日一單字」開始設定。"; a.addAction("好"); await a.present();
```

- 看到「安裝完成」後按左上角「Done」，回到首頁。剛剛那支安裝用的腳本可以往左滑刪掉。

**3. 第一次設定**
- 在 Scriptable 首頁點「**每日一單字**」。
- 跳出「設定 Gemini API Key」時，貼上家裡共用的 Key，再按「儲存」。Key 請找爸爸拿。
- 詢問定位權限時，選「**使用 App 時允許**」。天氣背景要靠定位。
- 選單裡點「預覽（中型）」，看到單字就成功了。

**4. 放到桌面**
- 長按桌面空白處，按左上角「**＋**」，搜尋「Scriptable」，選喜歡的大小後按「加入小工具」。
- 長按剛放好的小工具，點「**編輯小工具**」：
  - **Script**：選「每日一單字」
  - **Parameter**：填等級 `初級`、`中級` 或 `進階`。空白就是初級。

## 等級

| 等級 | 程度 |
|---|---|
| 初級（預設） | 國中英文、日檢 N5～N4 |
| 中級 | 多益 600、日檢 N3 |
| 進階 | 多益 800 以上、日檢 N2～N1（仍以生活用語為主） |

## 常見問題

- **會自己更新嗎？** 會。程式每天檢查一次有沒有新版，有的話自動換掉，不用重新安裝。也可以在選單點「檢查更新」。
- **今天的字不喜歡？** 在 Scriptable 點「每日一單字」，選「重新產生今日單字」。
- **想看下雨天的樣子？** 選單裡點「預覽各種天氣背景」。
- **小工具顯示的是備用單字？** 代表網路或 API 暫時出問題，程式 30 分鐘後會自己再試。

---

## 開發者說明

| 檔案 | 用途 |
|---|---|
| `DailyWord.js` | 主程式（Scriptable） |
| `install.js` | 安裝程式（內容和上面第 2 步那段相同） |
| `preview_template.html` / `build_preview.ps1` | 執行 `build_preview.ps1` 會產生 `preview.html`，在電腦上看背景效果 |
| `CHANGELOG.md` | 更新日誌 |

**發佈新版**
1. 把 `DailyWord.js` 最上面的 `SCRIPT_VERSION` 版號加一。
2. 寫好 `CHANGELOG.md`。
3. commit 後推到 `main`。

手機最慢 24 小時內會自動更新。GitHub 的 raw 檔案大約有 5 分鐘快取。

**運作方式**
- **單字**：用 Google AI Studio（Gemini API 免費額度）產生，每個等級每天只呼叫一次，結果存在手機上。
- **避免重複**：最近 365 個出過的字會一起告訴 Gemini，請它不要再出。
- **出錯時**：改用程式內建的備用單字。
- **天氣**：用 Open-Meteo（免費、不用 Key），每 30 分鐘更新一次。
- **API Key**：只存在各支手機的鑰匙圈（Keychain），**不會**放進這個 repo。
- **模型**：依序試 `gemini-flash-latest` → `gemini-2.5-flash` → `gemini-2.0-flash`，可以改 `GEMINI_MODELS`。
