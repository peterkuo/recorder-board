# recorder-board 專案交接

## 目標與使用情境
- 專為台灣國小三～六年級音樂課與陪讀家長／老師設計的「高音直笛指法板（Soprano Recorder Chart）」，同時支援 18 語系。
- 全裝置通用（桌機左右雙欄、手機單欄直握且核心指孔與切換清楚好按）。

## 使用者已確認的偏好、專案例外及原因
- 使用者授權全自動建立、驗收、Git 本機提交、GitHub 公開倉與 Pages 發布、投遞箱排入公開目錄與標準收尾。
- 視覺嚴守 `TASTE.md`：清爽無印原木教具風、零 emoji 圖示、零廉價卡通插畫、零外部 CDN、≥44px 觸控熱區、`tabular-nums` 零抖動。
- 分享按鈕依 R053 屬「帶參數查詢／互動練習型工具」，放置於主頁副控制列右側（`#sys=&mode=&note=&pool=`）。
- 當前標記為 `v001 · Beta`（`version.js` 嚴格保持 `const RELEASE = 'v001';`）。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主介面、響應式原木教具樣式、SVG 互動指笛與五線譜、WebAudio 柔和直笛合成、出題按孔練習。
- `recorder-data.js`：27 個半音（C5–D7）巴洛克式（B）／德式（G）標準指法表、異名同音、五線譜位置與反查／差異比對邏輯。
- `locales.js`：18 語系完整介面、說明與錯誤文案。
- `site.js` / `sw.js` / `download.js` / `versions.js` / `version.js`：雙快取隔離更新、離線下載、歷史版本與 GoatCounter 統計。
- 資料保存：`localStorage` 單一鍵 `recorder-board:state`（`schemaVersion: 1`，含 `try/catch` 安全包裝，僅存語言、制式、升降偏好、出題範圍、最後音名與最高連對）。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs`（亦由 `prepare-preview.mjs` 觸發）產生 `offline.html`，內嵌所有核心 CSS/JS（含 `recorder-data.js`）與完整 `LICENSE`。
- `docs/RIGHTS.md` 已逐項登錄原創程式、SVG、圖示與演算法音色。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25：以 `webapp-kit` 最新規範建立首版 `v001 · Beta`（已核對 `AGENTS.md`、`TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md`）。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- Local 測試清單（`catalog.mjs`）：已登記 `recorder-board`（「高音直笛指法板」）。
- GitHub 公開 `webApps` 目錄：待建倉與 Pages 上線後以投遞箱模式（`--queue`）登記。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/smoke.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/recorder-board`（`main` 分支根目錄，待冷卻到期建立）
- 正式網址：`https://peterkuo.github.io/recorder-board/`（待啟用 Pages）

## 如何查核線上版本與本機待發布內容
- 線上檢查：`node tools/smoke.mjs --url https://peterkuo.github.io/recorder-board/`

## 統計、搜尋驗證及索引狀態
- GoatCounter 僅於正式站連線開啟時送出固定路徑 `/recorder-board/` 瀏覽計數；無額外搜尋驗證標籤。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：19 / 19 通過（含巴洛克 B vs 德式 G 27 音指法唯一性、反查與 F/F♯ 核心斷言）。
- `stability-lint.mjs recorder-board`：0 error, 0 warn。
- `stability-smoke.mjs recorder-board`：5 / 5 通過（clean-load、corrupt-storage、3 viewports、offline、rapid-clicks）。
- `knowledge-check.mjs recorder-board`：0 error, 0 warn。
- 瀏覽器深層驗證（桌面 `1280×800`、手機 `390×844`、`zh-TW`/`en`/`de`/`ar` RTL、`file://` `offline.html`）：0 error、0 水平溢位、38 顆可見按鈕最小高度均 ≥ 44px。
- 實機待測：iOS Safari（靜音側鍵與 WebAudio 音量、加入主畫面、半按孔雙指觸控手感）與 Android Chrome 安裝啟動。

## 已知限制與下一步
- 本機 `main` 已提交 `v001 · Beta`（`3f31929`）；目前因共用 `gh-throttle`（`createRepository`）冷卻至 `2026-12-25T11:17:34.179Z`（`secondary rate limit on flip-score`），暫候建倉、啟用 Pages 與投遞箱排隊。
- 超高音 `C♯7`、`D7` 指法可能依不同品牌笛型與氣流微調。
- 轉正（移除 `Beta`）前需補齊 5 角色黑盒假人驗貨（Persona QA）。
