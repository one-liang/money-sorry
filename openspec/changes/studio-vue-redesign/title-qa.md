# 新版 Studio 工具名稱驗收

基準 b121ea8ecb14d9391d513e5f02049e26ee11d512。專案沒有 AGENTS.md，依 CLAUDE.md、README、OpenSpec、Impeccable 和 cloud-delivery 檢查。

- 頁首與分頁顯示「STUDIO / 遮罩＋套框」，裝飾斜線不朗讀，窄螢幕分兩行。輸出命名範例改為「新品」。檢查單一 h1、可及名稱、中文可見、分頁標題和新版 DOM 不含文字品牌。相框稿件、輸出規則、舊版與獨立工具不變。
- Chromium 使用 /money-sorry/studio.html 與 /actual/studio.html 檢查頁首、鍵盤切換及返回。320、390、768、1366 的淺暗主題使用相同三張合成圖比對，九個清單元素的寬高均一致。首次 1366 淺色清單截圖有 30 個像素差異，色值最大差 2，等候 900ms 重拍後差異為零。其餘七組清單截圖首次即相同。全頁可見變動為頁首和命名提示。
- npm run lint、typecheck、build、npm test（5/5）及 verify:theme、verify:table、verify:privacy、verify:switch、verify:controlled 均通過。涵蓋系統主題與 158 筆對比、焦點、320 寬百筆長檔名、勾選、拖曳動畫與取消、減少動態、雙向切換與未存提醒、受控偵測、手動畫框、下載像素、ZIP 和網路限制。檢視原始碼差異，未更動引擎和網路行為。
- 僅離線預覽包停用 JAN 並加 CSP。四寬度驗證雙向切換、阻擋外連，20 個檔案 ZIP 完整性通過。SHA-256 為 1449ae46f8e4628b069d70134482f6627731dc84a0ada02091b06f5b82285215。
- 使用 Chromium 模擬裝置，未測真機或螢幕閱讀器。未連正式 API、未部署。本輪未重跑原始全套，前輪 658 通過，Studio 6 項及 censor 1 項真實 ONNX 正例未命中，尚缺可用正例。保留原測試，受控結果不計為真實正例。
