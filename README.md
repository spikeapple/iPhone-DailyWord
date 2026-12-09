# 英文日文每日一單字（iPhone 桌面小工具）

每天在 iPhone 桌面顯示一個生活常用單字。背景會跟著當地天氣變化，下雨天就是雨天背景；左上角顯示目前溫度和今日高低溫，右上角顯示所在的區。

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
- 詢問定位權限時，選「**使用 App 時允許**」。天氣背景、溫度和地區名稱都要靠定位。
- 選單裡點「預覽（中型）」，看到單字就成功了。

**4. 放到桌面**
- 長按桌面空白處，按左上角「**＋**」，搜尋「Scriptable」，選喜歡的大小後按「加入小工具」。
- 長按剛放好的小工具，點「**編輯小工具**」：
  - **Script**：選「每日一單字」
  - **Parameter**：留空白就好（等級的設定方法見下面「等級」）。

## 按鈕、單字卡與單字庫

- **‹ › 按鈕**：中型、大型小工具的右下角有兩個小箭頭。點「‹」看上一個字，點「›」看下一個字。點了會跳到 Scriptable 的單字卡畫面（這是 iPhone 的限制，桌面小工具本身不能直接換字）。
- **小型小工具**：沒有箭頭，點一下小工具就會打開單字卡。
- **單字卡**：上面寫等級、日期、第幾個；中間是四行單字；底下有「‹ 上一個」「下一個 ›」，最下面一列是「關閉」。已經是第一個字，再按上一個會提示「已經是第一個字」。已經是最後一個字，再按下一個會請 AI 再出一個新字，每個等級每天最多加 20 個。
- **單字庫（複習）**：在 Scriptable 點「每日一單字」，選「單字庫（複習）」。會依初級、中級、進階列出出過的所有字，最新的在最上面，點一個字就能看單字卡，之後按上一個 / 下一個會從那個字繼續。
- 單字庫存在 iCloud（腳本放在 iCloud 時）或這支手機裡，檔名 `words_db.json`。

## 鎖定畫面

鎖定畫面 → 自訂 → 加入小工具 → Scriptable → 選**長方形**那塊，點「Set up」：Script 選「每日一單字」（或等級腳本），When Interacting 選 Run Script。
顯示三行單字，右邊是天氣圖示、目前溫度和今日高低溫（鎖定畫面只能單色）。點一下會打開單字卡。
字太小或太大：App 選單「鎖定畫面字體」選 大 / 中 / 小（預設 中）。

## 等級

| 等級 | 程度 |
|---|---|
| 初級（預設） | 國中英文、日檢 N5～N4 |
| 中級 | 多益 600、日檢 N3 |
| 進階 | 多益 800 以上、日檢 N2～N1（仍以生活用語為主） |

**選等級的方法**（擇一即可）
- **整支手機用同一個等級（最簡單）**：在 Scriptable 點「每日一單字」，選「設定等級」，點初級 / 中級 / 進階。
- **同一支手機放不同等級的小工具**：在選單點一次「建立三個等級的腳本」，會多出「每日一單字-初級」「每日一單字-中級」「每日一單字-進階」。編輯小工具時，在 **Script** 下拉選單選想要的等級，Parameter 留空白。
- 進階用法：Parameter 仍然可以直接打 `初級`、`中級`、`進階`，會優先採用。

優先順序：Parameter → Script 選的等級腳本 → 選單「設定等級」→ 初級。

## 常見問題

- **會自己更新嗎？** 會。程式每天檢查一次有沒有新版，有的話自動換掉，不用重新安裝。也可以在選單點「檢查更新」。
- **今天的字不喜歡？** 在 Scriptable 點「每日一單字」，選「重新產生今日單字」。
- **想看下雨天的樣子？** 選單裡點「預覽各種天氣背景」。
- **按了「‹ ›」回到桌面，小工具的字沒有馬上換？** 小工具什麼時候重新整理是 iPhone 決定的，回到桌面後可能要等一下（有時幾分鐘）才會換成你剛選的字。想立刻看到，可以直接在單字卡裡看。
- **小工具顯示的是備用單字？** 代表網路或 API 暫時出問題，程式 30 分鐘後會自己再試。

---

## 開發者說明

| 檔案 | 用途 |
|---|---|
| `DailyWord.js` | 主程式（Scriptable） |
| `install.js` | 安裝程式（內容和上面第 2 步那段相同） |
| `preview_template.html` / `build_preview.ps1` | 執行 `build_preview.ps1` 會產生 `preview.html`，在電腦上看背景效果 |
| `CHANGELOG.md` | 更新日誌 |
| `ERROR_LOG.md` | 錯誤紀錄（遇過的問題、原因、怎麼修） |
| `AI_TASKS.md` | AI 交辦事項清單（Opus 規劃 / Sonnet 寫程式 / Haiku 收集資料） |

**發佈新版**
1. 把 `DailyWord.js` 最上面的 `SCRIPT_VERSION` 版號加一。
2. 寫好 `CHANGELOG.md`。
3. commit 後推到 `main`。

手機最慢 24 小時內會自動更新。GitHub 的 raw 檔案大約有 5 分鐘快取。

**運作方式**
- **單字**：用 Google AI Studio（Gemini API 免費額度）產生，每個等級每天只呼叫一次，結果存在手機上。
- **避免重複**：單字庫裡最近 500 個英文字會一起告訴 Gemini 請它不要再出；如果它還是回傳重複的字（英文或日文相同，跨等級也算），會自動重抽，最多 3 次，仍然重複就改用備用字。
- **單字庫**：`words_db.json`，每筆有 id、等級、日期、中英日文、來源（gemini / backup）。腳本在 iCloud 內就存 iCloud，否則存本機。備用字之後會被 Gemini 的字換掉。
- **按鈕**：小工具上的按鈕只是帶網址的文字（`scriptable:///run/...?action=prev|next|card&level=...`），點了會打開 Scriptable 執行腳本並顯示單字卡；「目前在看哪個字」記在 `nav_state.json`（每個等級各一份，隔天自動失效）。
- **出錯時**：改用程式內建的備用單字。
- **天氣**：用 Open-Meteo（免費、不用 Key），每 30 分鐘更新一次，包含目前溫度和今日高低溫。
- **地區名稱**：用 iPhone 內建的地名反查（Location.reverseGeocode），優先顯示「區／鄉／鎮」；移動超過 1 公里才重新查。
- **API Key**：只存在各支手機的鑰匙圈（Keychain），**不會**放進這個 repo。
- **模型**：每天先問 Google 這把 Key 能用哪些 Flash 模型，自動挑最新的；查不到才用 `GEMINI_MODELS`。出問題時，在選單點「測試 Gemini 連線」可以看到每個模型的狀況。

## 資料來源與授權

- **天氣**：[Weather data by Open-Meteo.com](https://open-meteo.com/)，授權為 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本程式只讀取目前溫度、天氣代碼和今日高低溫來決定背景，沒有修改資料。Open-Meteo 的免費 API 僅限非商業使用。
- **地區名稱**：用 iPhone 內建的地名反查（Apple），只在手機上使用，不會傳到其他地方。
- **每天的單字**：由 Google Gemini API 產生（依 Google 的 [Gemini API 使用條款](https://ai.google.dev/gemini-api/terms)）。免費版的提示詞和回應可能被 Google 用來改進產品，本程式送出的只有等級和最近出過的英文單字，不含個人資料。
- **備用單字**：常用的生活詞彙，由本專案自行整理。
- **背景圖**：天氣場景全部由程式自行繪製，沒有使用其他人的圖片。
- **本程式**：僅供個人和家人使用，不收費、不上架。
