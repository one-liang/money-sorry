# Studio 新版精簡驗收

## 已完成

從 feature/studio-vue-redesign 的 831485f7a57097f199809235086c3bb2e74416a9 接續。未找到 AGENTS.md。依 CLAUDE.md、README、OpenSpec、cloud-delivery 與離線 Impeccable 的操作、精簡、響應和收尾指引驗收。

1. 新版移除使用說明原始 DOM、樣式、常駐照片處理聲明和盾牌圖示。保留欄位提示、錯誤、警示、切換前確認和 JAN 查詢範圍。未修改影像、下載、網路或切換程式。舊版與另兩工具的 HTML 未改。
2. 頁首移除通用光圈圖示，暫以「錢錢抱歉」單一 h1 呈現。版本與主題控制靠右，保留左側選圖右側預覽及手機操作順序。
3. 重新產出 studio-ui、dist 與離線包。離線包保留影像引擎、模型及 WASM，額外套用同源 CSP 和停用 JAN。離線包 SHA-256 為 54f1f3ac607d1359701809bdb8609d65a02bb323168e3fdfef64885c4c1278ef。

## 進行中

官方圖檔待取得。已核對 git ls-remote --heads origin 的 12 個分支樹、本機 100 筆提交的檔名、改版前 119bd2aa 的 studio.html 與 Library 標題。專案只有 assets/frame.png 與 assets/reference/ 下的 sample-output.jpeg、sample-photo.webp。舊頁首 h1 為「遮罩＋套框」，兩個 img 是商品照及外框。Library 未找到可對應的官方原檔。沒有裁切輸出框、重畫或使用其他品牌檔案。未驗證官方圖檔載入、長寬比和明暗模式適配。

## 測試結果

| 項目 | 證據及結論 |
|---|---|
| 工程 | npm run lint、npm run typecheck、npm test（4/4）、npm run build 成功 |
| 介面 | npm run verify:theme 驗證 Chromium 320、390、768、1366px 的明暗與系統變更、鍵盤焦點、單一品牌標題、控制靠右、無溢位及移除文案。102 次顏色取樣通過。品牌文字對比為淺色 8.82:1、暗色 11.83:1，JAN 提示為 7.14:1、9.13:1 |
| 影像與切換 | verify:ui、verify:controlled、verify:switch 與離線 --offline。兩種包各 8 組，兩版選圖、縮放、取消保留工作、手動遮罩、套框、1000×1000 輸出中心黑色、確認後空白。切換測試 1366 使用真實 ONNX，三種窄版使用受控輸出 |
| 網路 | verify:privacy 檢查合成檔與 ZIP、模型、裁切、遮罩、下載和反向攔截，未呼叫正式 JAN 或 relay。離線包另在本機 /actual/ 下四種寬度測試禁用 JAN、CSP 阻擋外連、雙向切換，無非預期請求 |
| 靜態入口 | 根目錄與 dist 的本機 /money-sorry/、index.html、studio.html、studio-legacy.html、censor.html 均可用。模型、WASM、框圖與靜態檔比對成功。另測 Vite dev、file 限制 |
| 原回歸 | amiami 145/145、spec-ja 85/85、relay 60/60、fit 50/50、preview-adjust 45/45、studio-import 65/65、studio 177/183、censor 28/29。共 655 通過、7 失敗。另跑舊版 JAN 65/65。原本 6 個說明文案斷言不變，改由仍有說明的舊版執行。新版新增 3 項移除及告知斷言 |

## 問題與 Code Review

初版 JAN 告知隨焦點收合造成點擊清空時移位，改用既有訊息列待機位置，重測「清空後 JAN 欄位也空了」及進度不位移通過。兩版 JAN 共用測試埠，首次同時啟動衝突，分開執行均成功。與上一輪相同，12 張合成圖零框，studio.mjs 509、510、522、594、821、842 及 censor.mjs 115 的命中、摘要、下載標記與重選保留斷言未過。受控七項通過，不能證明真實命中。未測實機、Safari、正式 Pages、真實第三方服務或完整 WCAG 認證。

## 下一步

離線包完整解壓後，在該目錄執行 python3 -m http.server 8000 --bind 127.0.0.1，開啟 http://127.0.0.1:8000/studio.html。可交由總窗口更新私有預覽。沒有推送、合併或部署。

## 需要決定

請提供官方 Logo 原檔或可信來源。若仍要完成模型正命中，需已授權、安全且已知命中的測試資料，條件見 switch-qa.md。
