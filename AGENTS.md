# recorder-board 專案規則

此為獨立的 GitHub Pages Web App，位於 `C:\projects\webApp\recorder-board`（預設分支 `main`）。開工前先讀 `../webapp-kit/AGENTS.md` 及其共用章節，再依序讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md` 與 `docs/RIGHTS.md`。用繁體中文（台灣）溝通。

## 專案定位與核心規格

- 中文名稱：**高音直笛指法板**（英文：`Soprano Recorder Chart`）
- 目標族群：台灣國小三～六年級音樂課學生、陪讀家長與老師（完整支援 18 語系，預設 `en`，`zh-TW` 與 `en` 特別打磨自然）。
- 核心功能：清爽直式原木 8 孔高音直笛剖面互動圖、頂部明確「巴洛克式（英式 · B）／德式（G）」指法切換、C5–D7（含 ♯F、♭B 等考音）音名選擇與指孔反查、0/6/7 孔支援半按孔、柔和 WebAudio 直笛音色合成、高音譜號五線譜與唱名同步、出題按孔練習、R053 主頁參數分享（`#sys=&mode=&note=&pool=`）、離線單檔 `offline.html` 與 Service Worker。
- 當前版本階段：`v001 · Beta`（`version.js` 維持嚴格 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）。

## 驗證與發布指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/smoke.mjs
```

- 發布前須通過 `../webapp-kit/tools/stability-lint.mjs recorder-board` 與 `stability-smoke.mjs recorder-board`。
- 轉正（移除 `Beta` 標記）前須依 `../webapp-kit/docs/PERSONA-QA.md` 通過 5 角色黑盒假人驗貨。
- 公開目錄登記建議使用投遞箱模式：`node tools/publish-app.mjs recorder-board --publish --queue`（於 `webapp-kit` 執行，沿用自身鎖）。

## 專案例外

- （目前無偏離共通規範之例外）
