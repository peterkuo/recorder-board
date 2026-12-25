# recorder-board 素材與授權

本專案所有程式、SVG 向量圖形（原木 8 孔直笛剖面圖、高音譜號五線譜、介面線條圖示）、PNG 應用程式圖示（`tools/icons.mjs` 產生）與 WebAudio 合成音色均為原創製作；通用架構、更新機制、離線打包與工具腳本沿用本機 `webapp-kit`（MIT 授權）。

| 內容與來源 | 權利人與授權 | 修改與散布條件 | 聲明位置及查核日期 |
| --- | --- | --- | --- |
| 程式、CSS、SVG 圖形、18 語系文案 | TaiOne · MIT License | 自由使用、修改與再散布，須保留原授權聲明 | `LICENSE`、`offline.html`（2026-12-25） |
| 應用程式圖示 (`icons/app-180/192/512.png`) | TaiOne · MIT License（`tools/icons.mjs` 程式繪製） | 同上，無第三方素材 | `tools/icons.mjs`（2026-12-25） |
| WebAudio 柔和直笛合成音色 | TaiOne · MIT License（即時演算法合成） | 無外部音檔或取樣 | `app.js`（2026-12-25） |
| 高音直笛標準指法對照數據（巴洛克式 B / 德式 G） | 樂理公共領域事實（對照 Yamaha YRS-24B / YRS-23 公開標準） | 僅記錄音孔開關事實，未複製原廠圖檔或文字 | `recorder-data.js`（2026-12-25） |
| 系統字型 | 作業系統內建字型 | 無嵌字檔、無外部字型 CDN | `style.css`（2026-12-25） |

TaiOne 僅作個人筆名（諧音「臺灣」），商標已沿用既有查核紀錄，不再重複查核。

## 瀏覽統計（2026-12-25）

僅在正式站 `https://peterkuo.github.io/recorder-board/` 連線開啟時以 [GoatCounter 計數端點](https://www.goatcounter.com/help/pixel) 統計一次瀏覽（固定路徑、排除參數與練習紀錄）。本機、預覽、歷史檔與下載的 `offline.html` 均不送出任何統計請求。
